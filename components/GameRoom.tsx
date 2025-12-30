
import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { db, ref, set, onValue, update, remove, onDisconnect, off } from '../firebase';
import { UserState, Room, Player } from '../types';
import { Share2, ArrowLeft, Trophy, Timer, Zap, Trash2, Heart } from 'lucide-react';
import confetti from 'canvas-confetti';

interface GameRoomProps { user: UserState; }

const GAME_DURATION = 30; 
const FLY_LIFESPAN = 1200; // 파리 생존 시간을 살짝 줄여 더 난이도 있게

const GameRoom: React.FC<GameRoomProps> = ({ user }) => {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const [room, setRoom] = useState<Room | null>(null);
  const [timeLeft, setTimeLeft] = useState(GAME_DURATION);
  const [flies, setFlies] = useState<{ id: number; x: number; y: number; createdAt: number; offset: number }[]>([]);
  const gameIntervalRef = useRef<any>(null);
  const flyIntervalRef = useRef<number | null>(null);
  const nextFlyId = useRef(0);

  useEffect(() => {
    if (!roomId) return;
    const roomRef = ref(db, `rooms/${roomId}`);
    onValue(roomRef, (snapshot) => {
      const data = snapshot.val() as Room;
      if (!data) {
        navigate('/lobby');
        return;
      }
      setRoom({ ...data, id: roomId });
    });

    const playerRef = ref(db, `rooms/${roomId}/players/${user.uid}`);
    set(playerRef, {
      uid: user.uid,
      name: user.displayName || '멋진 친구',
      photoURL: user.photoURL || '',
      score: 0,
      ready: true,
    });

    onDisconnect(playerRef).remove();

    const hostIdRef = ref(db, `rooms/${roomId}/hostId`);
    onValue(hostIdRef, (snapshot) => {
      if (snapshot.val() === user.uid) {
        onDisconnect(roomRef).remove();
      }
    });

    return () => {
      off(roomRef);
      if (gameIntervalRef.current) clearInterval(gameIntervalRef.current);
      if (flyIntervalRef.current) cancelAnimationFrame(flyIntervalRef.current);
    };
  }, [roomId, user.uid, navigate]);

  useEffect(() => {
    if (room?.status === 'playing') {
      const start = room.gameStartedAt || Date.now();
      const interval = setInterval(() => {
        const now = Date.now();
        const elapsed = Math.floor((now - start) / 1000);
        const remaining = Math.max(0, GAME_DURATION - elapsed);
        setTimeLeft(remaining);

        if (remaining <= 0) {
          clearInterval(interval);
          if (room.hostId === user.uid) {
            handleGameEnd();
          }
        }
      }, 100);
      gameIntervalRef.current = interval;
      return () => clearInterval(interval);
    }
  }, [room?.status, room?.gameStartedAt]);

  useEffect(() => {
    if (room?.status === 'playing') {
      const spawnFly = () => {
        setFlies(prev => {
          if (prev.length >= 25) return prev; 
          return [...prev, {
            id: ++nextFlyId.current,
            // 8% ~ 92% 사이의 영역에서 골고루 등장 (하단 영역 확실히 확보)
            x: Math.random() * 84 + 8,
            y: Math.random() * 84 + 8,
            createdAt: Date.now(),
            offset: Math.random() * 3000 
          }];
        });
      };

      const spawnInterval = setInterval(spawnFly, 250); // 출현 속도 살짝 증가

      const updateFlies = () => {
        const now = Date.now();
        setFlies(prev => 
          prev
            .filter(fly => now - fly.createdAt < FLY_LIFESPAN)
            .map(fly => {
              const jitterX = (Math.sin((now + fly.offset) / 35) * 1.0);
              const jitterY = (Math.cos((now + fly.offset) / 35) * 1.0);
              return {
                ...fly,
                x: Math.max(5, Math.min(95, fly.x + jitterX)),
                y: Math.max(5, Math.min(95, fly.y + jitterY)),
              };
            })
        );
        flyIntervalRef.current = requestAnimationFrame(updateFlies);
      };

      flyIntervalRef.current = requestAnimationFrame(updateFlies);
      return () => {
        clearInterval(spawnInterval);
        if (flyIntervalRef.current) cancelAnimationFrame(flyIntervalRef.current);
      };
    }
  }, [room?.status]);

  const startGame = () => {
    if (room?.hostId !== user.uid) return;
    const roomRef = ref(db, `rooms/${roomId}`);
    update(roomRef, {
      status: 'playing',
      gameStartedAt: Date.now(),
      winner: null,
    });
    const playersRef = ref(db, `rooms/${roomId}/players`);
    const updates: any = {};
    Object.keys(room.players).forEach(pid => {
      updates[`${pid}/score`] = 0;
    });
    update(playersRef, updates);
  };

  const handleGameEnd = async () => {
    const players = Object.values(room?.players || {}) as Player[];
    const sorted = [...players].sort((a, b) => b.score - a.score);
    const winnerName = sorted[0]?.name || '없음';
    
    update(ref(db, `rooms/${roomId}`), {
      status: 'finished',
      winner: winnerName
    });

    confetti({
      particleCount: 150,
      spread: 70,
      origin: { y: 0.6 }
    });
  };

  const catchFly = (flyId: number) => {
    if (room?.status !== 'playing') return;
    setFlies(prev => prev.filter(f => f.id !== flyId));
    const scoreRef = ref(db, `rooms/${roomId}/players/${user.uid}/score`);
    const currentScore = room?.players[user.uid]?.score || 0;
    set(scoreRef, currentScore + 1);
  };

  const shareLink = () => {
    const url = window.location.href;
    navigator.clipboard.writeText(url);
    alert('방 주소가 복사되었어요!');
  };

  const leaveRoom = async () => {
    if (room?.hostId === user.uid) {
      if (window.confirm("방장이 나가면 방이 사라져요. 정말 나갈까요?")) {
        await remove(ref(db, `rooms/${roomId}`));
        navigate('/lobby');
      }
    } else {
      await remove(ref(db, `rooms/${roomId}/players/${user.uid}`));
      navigate('/lobby');
    }
  };

  const playersList = Object.values(room?.players || {}) as Player[];

  if (!room) return null;

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-green-50 select-none">
      {/* 상단바 */}
      <div className="bg-white px-4 py-3 shadow-lg flex justify-between items-center z-10 border-b-4 border-green-100 h-16">
        <button onClick={leaveRoom} className="p-2 bg-gray-50 hover:bg-red-50 text-gray-500 rounded-xl transition-all font-black">
          <ArrowLeft size={20} />
        </button>
        
        <div className="flex-1 text-center">
          {room.status === 'playing' ? (
            <div className="flex items-center justify-center gap-2 bg-red-50 w-fit mx-auto px-4 py-1 rounded-full border-2 border-red-200">
              <span className="text-red-600 font-black text-xl tabular-nums">{timeLeft}초!</span>
            </div>
          ) : room.status === 'finished' ? (
            <span className="text-yellow-600 font-black">🏁 경기 종료!</span>
          ) : (
            <span className="text-blue-500 font-black text-sm">대결 대기 중...</span>
          )}
        </div>

        <div className="flex gap-2">
          {room.status === 'waiting' && (
            <button onClick={shareLink} className="p-2 bg-blue-500 text-white rounded-xl shadow-[0_3px_0_rgb(29,78,216)] active:translate-y-[3px] active:shadow-none">
              <Share2 size={20} />
            </button>
          )}
        </div>
      </div>

      {/* 게임 영역 - touch-action: none으로 확대 방지 */}
      <div className="flex-1 relative bg-green-100 overflow-hidden h-full game-area">
        {/* 풀밭 배경 */}
        <div className="absolute inset-0 opacity-5 pointer-events-none overflow-hidden flex flex-wrap gap-8 p-10">
           {Array.from({length: 40}).map((_, i) => <Heart key={i} size={32} className="text-green-800" fill="currentColor" />)}
        </div>
        
        {room.status === 'waiting' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 bg-green-50/70 backdrop-blur-sm z-20">
            <div className="bg-white p-6 rounded-[2.5rem] shadow-2xl border-b-4 border-green-400 max-w-sm w-full text-center">
              <h2 className="text-2xl font-black text-green-800 mb-4">입장한 친구들 ({playersList.length})</h2>
              <div className="space-y-3 mb-6 max-h-[250px] overflow-y-auto pr-2 custom-scrollbar">
                {playersList.map((p) => (
                  <div key={p.uid} className="flex items-center gap-3 bg-green-50 p-3 rounded-2xl border-2 border-green-100">
                    <img src={p.photoURL} className="w-10 h-10 rounded-full border-2 border-white shadow-sm" />
                    <span className="flex-1 text-left font-black text-green-900 truncate">{p.name}</span>
                  </div>
                ))}
              </div>

              {room.hostId === user.uid ? (
                <button
                  onClick={startGame}
                  className="w-full bg-yellow-400 hover:bg-yellow-500 text-yellow-900 font-black py-4 rounded-2xl shadow-[0_6px_0_rgb(202,138,4)] active:translate-y-[6px] active:shadow-none text-xl flex items-center justify-center gap-2"
                >
                  <Zap fill="currentColor" size={24} />
                  배틀 시작!!!
                </button>
              ) : (
                <p className="text-blue-700 font-black animate-bounce mt-2">방장이 시작하길 기다려요.. 👀</p>
              )}
            </div>
          </div>
        )}

        {room.status === 'playing' && (
          <div className="absolute inset-0 w-full h-full">
            {flies.map(fly => {
              const now = Date.now();
              const lifeLeft = FLY_LIFESPAN - (now - fly.createdAt);
              const opacity = Math.min(1, lifeLeft / 300); 
              const scale = lifeLeft > FLY_LIFESPAN - 150 ? 1.2 : (lifeLeft < 150 ? 0 : 1); 

              return (
                <div
                  key={fly.id}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    catchFly(fly.id);
                  }}
                  className="absolute w-20 h-20 flex items-center justify-center"
                  style={{
                    left: `${fly.x}%`,
                    top: `${fly.y}%`,
                    transform: `translate(-50%, -50%) scale(${scale})`,
                    opacity: opacity,
                    zIndex: 10,
                  }}
                >
                  <div className="relative active:scale-150 transition-transform">
                    {/* 파리 크기를 6xl -> 4xl로 축소 */}
                    <span className="text-4xl filter drop-shadow-lg animate-buzz block">🪰</span>
                    {/* 터치 판정 영역은 유지 */}
                    <div className="absolute inset-0 rounded-full bg-transparent scale-[2]"></div>
                  </div>
                </div>
              );
            })}
            
            <div className="absolute top-4 left-4 bg-white/80 px-4 py-2 rounded-2xl border-2 border-green-300 shadow-md pointer-events-none z-20">
               <span className="text-green-500 font-black text-xs block">내 점수</span>
               <span className="text-2xl font-black text-green-800">{room.players[user.uid]?.score || 0}점</span>
            </div>
          </div>
        )}

        {room.status === 'finished' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 bg-black/50 backdrop-blur-sm z-30">
            <div className="bg-white p-8 rounded-[3rem] shadow-2xl max-w-xs w-full text-center">
              <h2 className="text-2xl font-black text-gray-800 mb-4">🏆 대결 결과 🏆</h2>
              <div className="text-xl font-black text-blue-600 mb-6 p-2 bg-blue-50 rounded-xl">
                1등: {room.winner}
              </div>
              
              <div className="space-y-2 mb-6 border-t-2 border-gray-100 pt-4">
                {playersList.sort((a,b) => b.score - a.score).map((p, idx) => (
                  <div key={p.uid} className={`flex justify-between items-center p-2 rounded-xl ${idx === 0 ? 'bg-yellow-50' : 'bg-gray-50'}`}>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-black text-gray-400">{idx+1}</span>
                      <img src={p.photoURL} className="w-6 h-6 rounded-full" />
                      <span className="font-black text-gray-700 text-sm truncate max-w-[80px]">{p.name}</span>
                    </div>
                    <span className="text-green-600 font-black">{p.score}점</span>
                  </div>
                ))}
              </div>

              {room.hostId === user.uid && (
                <button
                  onClick={startGame}
                  className="w-full bg-green-500 text-white font-black py-3 rounded-xl shadow-[0_4px_0_rgb(21,128,61)] active:translate-y-[4px] active:shadow-none mb-3"
                >다시 대결!</button>
              )}
              <button onClick={() => navigate('/lobby')} className="text-gray-400 font-black text-sm">로비로 이동</button>
            </div>
          </div>
        )}
      </div>

      <style>{`
        @keyframes buzz {
          0%, 100% { transform: translate(0, 0) rotate(-4deg); }
          25% { transform: translate(2px, -2px) rotate(4deg); }
          50% { transform: translate(-2px, 1px) rotate(-3deg); }
          75% { transform: translate(1px, -1px) rotate(3deg); }
        }
        .animate-buzz {
          animation: buzz 0.07s linear infinite;
        }
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background-color: #4ade80; border-radius: 10px; }
      `}</style>
    </div>
  );
};

export default GameRoom;
