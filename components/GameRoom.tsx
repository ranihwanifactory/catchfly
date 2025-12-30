
import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { db, ref, set, onValue, update, remove, onDisconnect, off } from '../firebase';
import { UserState, Room, Player } from '../types';
import { Share2, ArrowLeft, Trophy, Timer, Zap, Trash2, Heart } from 'lucide-react';
import confetti from 'canvas-confetti';

interface GameRoomProps {
  user: UserState;
}

const GAME_DURATION = 30; // 초 단위
const FLY_LIFESPAN = 1500; // 파리가 화면에 머무는 시간 (밀리초)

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

  // 파리 생성 및 소멸 로직
  useEffect(() => {
    if (room?.status === 'playing') {
      // 파리 생성 타이머 (주기적으로 새로운 파리 등장)
      const spawnFly = () => {
        setFlies(prev => {
          if (prev.length >= 20) return prev; // 최대 마리수 제한
          return [...prev, {
            id: ++nextFlyId.current,
            x: Math.random() * 80 + 10, // 10% ~ 90% 범위 내 랜덤
            y: Math.random() * 80 + 10, // 10% ~ 90% 범위 내 랜덤
            createdAt: Date.now(),
            offset: Math.random() * 1000 // 각 파리마다 다른 흔들림 효과를 위해
          }];
        });
      };

      const spawnInterval = setInterval(spawnFly, 350); // 더 자주 나타나게 설정

      // 파리 수명 관리 및 움직임 애니메이션
      const updateFlies = () => {
        const now = Date.now();
        setFlies(prev => 
          prev
            .filter(fly => now - fly.createdAt < FLY_LIFESPAN) // 수명이 다한 파리 삭제
            .map(fly => {
              // 실제 파리처럼 미세하게 떨리는 움직임 추가
              const jitterX = (Math.sin((now + fly.offset) / 50) * 0.5);
              const jitterY = (Math.cos((now + fly.offset) / 50) * 0.5);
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
      particleCount: 200,
      spread: 90,
      origin: { y: 0.6 },
      colors: ['#4ADE80', '#FACC15', '#3B82F6', '#FF0000']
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
    alert('방 주소가 복사되었어요! 친구들에게 붙여넣어주세요!');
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
    <div className="min-h-screen flex flex-col overflow-hidden bg-green-50">
      {/* 상단바 */}
      <div className="bg-white p-4 shadow-xl flex justify-between items-center z-10 border-b-4 border-green-100">
        <button onClick={leaveRoom} className="p-3 bg-gray-50 hover:bg-red-50 text-gray-600 hover:text-red-500 rounded-2xl transition-all flex items-center gap-2 font-black shadow-sm active:translate-y-[2px]">
          <ArrowLeft size={24} />
          <span className="hidden sm:inline">나가기</span>
        </button>
        
        <div className="flex-1 text-center">
          <h1 className="text-2xl font-black text-green-700 tracking-tighter">
            {room.status === 'playing' ? (
              <div className="flex items-center justify-center gap-3 bg-red-50 w-fit mx-auto px-6 py-2 rounded-full border-2 border-red-200">
                <Timer className="animate-pulse text-red-500" size={28} />
                <span className="text-red-600 font-black text-3xl tabular-nums">{timeLeft}초!</span>
              </div>
            ) : room.status === 'finished' ? (
              <span className="text-yellow-600 text-3xl">🏁 대결 종료! 🏁</span>
            ) : (
              <span className="text-blue-500">대기실에서 친구 기다리기..</span>
            )}
          </h1>
        </div>

        <div className="flex gap-3">
          {room.status === 'waiting' && (
            <button onClick={shareLink} className="p-3 bg-blue-500 text-white rounded-2xl hover:bg-blue-600 transition-all shadow-[0_4px_0_rgb(29,78,216)] active:shadow-none active:translate-y-[4px]" title="초대하기">
              <Share2 size={24} />
            </button>
          )}
          {room.hostId === user.uid && (
            <button onClick={leaveRoom} className="p-3 bg-red-100 text-red-600 rounded-2xl hover:bg-red-200 transition-all shadow-sm active:scale-95">
              <Trash2 size={24} />
            </button>
          )}
        </div>
      </div>

      {/* 게임 영역 */}
      <div className="flex-1 relative bg-green-100 overflow-hidden cursor-crosshair">
        {/* 풀밭 느낌 배경 */}
        <div className="absolute inset-0 opacity-10 pointer-events-none select-none overflow-hidden flex flex-wrap gap-10 p-10">
           {Array.from({length: 20}).map((_, i) => <Heart key={i} size={48} className="text-green-800" fill="currentColor" />)}
        </div>
        
        {room.status === 'waiting' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 bg-green-50/70 backdrop-blur-sm z-20">
            <div className="bg-white p-8 rounded-[3.5rem] shadow-2xl border-b-8 border-green-400 max-w-sm w-full text-center">
              <h2 className="text-3xl font-black text-green-800 mb-6 flex items-center justify-center gap-2">
                 대결 멤버 <span className="text-green-500">({playersList.length})</span>
              </h2>
              <div className="space-y-4 mb-10 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                {playersList.map((p) => (
                  <div key={p.uid} className="flex items-center gap-4 bg-green-50 p-4 rounded-3xl border-4 border-green-100 shadow-sm transform transition-all hover:scale-[1.02]">
                    <img src={p.photoURL} className="w-12 h-12 rounded-full border-4 border-white shadow-md" alt={p.name} />
                    <span className="flex-1 text-left font-black text-green-900 text-xl truncate">{p.name}</span>
                    <div className="bg-green-400 text-white text-xs font-black px-3 py-1 rounded-full shadow-sm animate-pulse">참여함!</div>
                  </div>
                ))}
              </div>

              {room.hostId === user.uid ? (
                <button
                  onClick={startGame}
                  className="w-full bg-yellow-400 hover:bg-yellow-500 text-yellow-900 font-black py-5 rounded-3xl shadow-[0_8px_0_rgb(202,138,4)] transform transition-all active:shadow-none active:translate-y-[8px] text-2xl flex items-center justify-center gap-3"
                >
                  <Zap fill="currentColor" size={32} />
                  배틀 시작!!!
                </button>
              ) : (
                <div className="animate-bounce mt-4 bg-blue-100 p-4 rounded-2xl border-2 border-blue-200">
                  <p className="text-blue-700 font-black text-lg">방장이 시작하길 기다리는 중... 👀</p>
                </div>
              )}
            </div>
          </div>
        )}

        {room.status === 'playing' && (
          <div className="w-full h-full relative">
            {flies.map(fly => {
              const now = Date.now();
              const lifeLeft = FLY_LIFESPAN - (now - fly.createdAt);
              const opacity = Math.min(1, lifeLeft / 300); // 사라지기 0.3초 전부터 투명해짐
              const scale = lifeLeft > FLY_LIFESPAN - 200 ? 1.5 : (lifeLeft < 200 ? 0 : 1); // 등장/퇴장 애니메이션

              return (
                <div
                  key={fly.id}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    catchFly(fly.id);
                  }}
                  className="absolute w-20 h-20 flex items-center justify-center select-none"
                  style={{
                    left: `${fly.x}%`,
                    top: `${fly.y}%`,
                    transform: `translate(-50%, -50%) scale(${scale})`,
                    opacity: opacity,
                    transition: 'transform 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275), opacity 0.2s',
                  }}
                >
                  <div className="relative group cursor-pointer active:scale-75 transition-transform">
                    <span className="text-6xl filter drop-shadow-2xl select-none block animate-buzz">🪰</span>
                    {/* 터치 판정 범위를 넓히기 위한 투명 레이어 */}
                    <div className="absolute inset-0 rounded-full bg-red-400/0 active:bg-red-400/20 scale-150 transition-all"></div>
                  </div>
                </div>
              );
            })}
            
            {/* 상단 현재 내 점수 표시 */}
            <div className="absolute top-4 left-4 bg-white/90 backdrop-blur-md px-6 py-3 rounded-3xl border-4 border-green-300 shadow-xl pointer-events-none">
               <span className="text-green-500 font-black text-sm block">나의 점수</span>
               <span className="text-4xl font-black text-green-800">{room.players[user.uid]?.score || 0}점</span>
            </div>
          </div>
        )}

        {room.status === 'finished' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 bg-black/60 backdrop-blur-md z-30">
            <div className="bg-white p-10 rounded-[4rem] shadow-2xl border-b-8 border-yellow-500 max-w-sm w-full text-center transform animate-in zoom-in duration-300">
              <div className="w-24 h-24 bg-yellow-400 rounded-full flex items-center justify-center mx-auto mb-6 border-4 border-white shadow-xl animate-bounce">
                <Trophy size={48} className="text-white" fill="currentColor" />
              </div>
              <h2 className="text-4xl font-black text-gray-800 mb-2 tracking-tighter">축하합니다!</h2>
              <div className="text-2xl font-black text-blue-600 mb-8 p-3 bg-blue-50 rounded-2xl border-2 border-blue-100">
                🥇 승리자: {room.winner}
              </div>
              
              <div className="space-y-3 mb-10 border-t-4 border-gray-100 pt-6">
                <h3 className="text-gray-400 font-black text-sm mb-4">🏆 최종 순위 🏆</h3>
                {playersList.sort((a,b) => b.score - a.score).map((p, idx) => (
                  <div key={p.uid} className={`flex justify-between items-center p-3 rounded-2xl ${idx === 0 ? 'bg-yellow-50 border-2 border-yellow-200' : 'bg-gray-50'}`}>
                    <div className="flex items-center gap-3">
                      <span className={`text-lg font-black w-6 ${idx === 0 ? 'text-yellow-600' : 'text-gray-400'}`}>{idx+1}</span>
                      <img src={p.photoURL} className="w-8 h-8 rounded-full border border-white shadow-sm" alt={p.name} />
                      <span className="font-black text-gray-700 truncate max-w-[120px]">{p.name}</span>
                    </div>
                    <span className="text-green-600 font-black text-xl">{p.score}마리</span>
                  </div>
                ))}
              </div>

              {room.hostId === user.uid ? (
                <button
                  onClick={startGame}
                  className="w-full bg-green-500 hover:bg-green-600 text-white font-black py-5 rounded-[2rem] shadow-[0_6px_0_rgb(21,128,61)] transition-all active:shadow-none active:translate-y-[6px] text-2xl"
                >
                  한 번 더 대결!
                </button>
              ) : (
                <div className="p-4 bg-gray-100 rounded-2xl">
                  <p className="text-gray-500 font-black">방장이 다시 시작하길 기다려요..</p>
                </div>
              )}
              
              <button
                onClick={() => navigate('/lobby')}
                className="mt-6 w-full text-gray-400 font-black text-lg py-2 hover:text-gray-600 transition-colors"
              >
                로비로 돌아가기
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 실시간 리더보드 (미니) */}
      {room.status === 'playing' && (
        <div className="absolute bottom-6 left-6 space-y-3 pointer-events-none">
          {playersList.sort((a, b) => b.score - a.score).map((p, i) => (
            <div key={p.uid} className={`bg-white/90 backdrop-blur-sm p-3 rounded-[1.5rem] flex items-center gap-4 shadow-xl border-4 ${p.uid === user.uid ? 'border-green-400 scale-110 origin-left' : 'border-white'} transition-all`}>
              <div className="relative">
                <img src={p.photoURL} className="w-10 h-10 rounded-full border-2 border-white shadow-sm" alt={p.name} />
                <span className="absolute -top-2 -left-2 bg-yellow-400 text-[10px] font-black w-5 h-5 flex items-center justify-center rounded-full text-white border-2 border-white shadow-sm">{i+1}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[12px] font-black text-gray-500 leading-none">{p.name}</span>
                <span className="text-2xl font-black text-green-700 leading-none">{p.score}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <style>{`
        @keyframes buzz {
          0%, 100% { transform: translate(0, 0) rotate(-2deg); }
          25% { transform: translate(2px, -2px) rotate(2deg); }
          50% { transform: translate(-2px, 1px) rotate(-1deg); }
          75% { transform: translate(1px, -1px) rotate(1deg); }
        }
        .animate-buzz {
          animation: buzz 0.1s linear infinite;
        }
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background-color: #4ade80;
          border-radius: 10px;
        }
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-5px); }
          75% { transform: translateX(5px); }
        }
        .animate-shake {
          animation: shake 0.2s ease-in-out 0s 2;
        }
      `}</style>
    </div>
  );
};

export default GameRoom;
