
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { db, ref, set, push, onValue, signOut, auth, remove } from '../firebase';
import { UserState, Room } from '../types';
import { LogOut, Plus, Play, User, Users, Trophy } from 'lucide-react';

interface LobbyProps { user: UserState; }

const Lobby: React.FC<LobbyProps> = ({ user }) => {
  const [rooms, setRooms] = useState<Room[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    const roomsRef = ref(db, 'rooms');
    const unsubscribe = onValue(roomsRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const roomList: Room[] = [];
        Object.keys(data).forEach((id) => {
          const roomData = data[id];
          const playerCount = roomData.players ? Object.keys(roomData.players).length : 0;
          
          // 플레이어가 0명이면 즉시 삭제 (DB 정리)
          if (playerCount === 0) {
            remove(ref(db, `rooms/${id}`));
          } else if (roomData.status === 'waiting') {
            roomList.push({ ...roomData, id });
          }
        });
        setRooms(roomList);
      } else {
        setRooms([]);
      }
    });

    return () => unsubscribe();
  }, []);

  const createRoom = async () => {
    const roomsRef = ref(db, 'rooms');
    const newRoomRef = push(roomsRef);
    const roomId = newRoomRef.key;

    if (roomId) {
      const roomData: Partial<Room> = {
        hostId: user.uid,
        hostName: user.displayName || '멋진 친구',
        status: 'waiting',
        createdAt: Date.now(),
        players: {
          [user.uid]: {
            uid: user.uid,
            name: user.displayName || '익명',
            photoURL: user.photoURL || '',
            score: 0,
            ready: true,
          }
        }
      };
      await set(newRoomRef, roomData);
      navigate(`/room/${roomId}`);
    }
  };

  const joinRoom = (roomId: string) => {
    navigate(`/room/${roomId}`);
  };

  return (
    <div className="p-4 max-w-4xl mx-auto h-screen overflow-y-auto custom-scrollbar">
      <header className="flex items-center justify-between mb-6 bg-white p-4 rounded-[2rem] shadow-xl border-4 border-green-100">
        <div className="flex items-center gap-3">
          <div className="relative">
            <img src={user.photoURL || ''} alt="프로필" className="w-12 h-12 rounded-full border-2 border-green-400" />
            <div className="absolute -bottom-1 -right-1 bg-green-500 w-4 h-4 rounded-full border-2 border-white"></div>
          </div>
          <div>
            <h2 className="text-xl font-black text-green-700 leading-tight truncate max-w-[150px]">{user.displayName}님</h2>
            <p className="text-xs text-green-500 font-bold">파리 사냥 준비! 🎯</p>
          </div>
        </div>
        <button
          onClick={() => signOut(auth)}
          className="p-2 bg-red-50 text-red-500 rounded-xl hover:bg-red-100 transition-all border-2 border-red-100"
        >
          <LogOut size={20} />
        </button>
      </header>

      <main>
        <div className="flex flex-col md:flex-row gap-6">
          <div className="md:w-1/3">
            <button
              onClick={createRoom}
              className="w-full bg-yellow-400 hover:bg-yellow-500 text-yellow-900 rounded-[2.5rem] shadow-[0_8px_0_rgb(202,138,4)] flex flex-col items-center justify-center p-8 gap-4 transition-all transform active:translate-y-[8px] active:shadow-none border-4 border-yellow-200"
            >
              <div className="bg-white p-4 rounded-2xl shadow-inner">
                <Plus size={40} strokeWidth={3} />
              </div>
              <span className="text-2xl font-black">방 만들기</span>
            </button>
          </div>

          <div className="md:w-2/3">
            <div className="flex items-center gap-2 mb-4">
              <Users className="text-green-600" size={28} />
              <h3 className="text-2xl font-black text-green-800">대기 방 ({rooms.length})</h3>
            </div>

            {rooms.length === 0 ? (
              <div className="bg-white p-12 rounded-[2.5rem] shadow-inner border-4 border-dashed border-green-100 text-center">
                <p className="text-green-400 font-black text-lg">아직 방이 없어요!</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {rooms.map((room) => (
                  <div
                    key={room.id}
                    className="bg-white p-5 rounded-[2rem] shadow-lg border-4 border-green-50 hover:border-green-300 transition-all"
                  >
                    <div className="flex items-center gap-2 mb-4">
                      <User size={18} className="text-blue-500" />
                      <h4 className="font-black text-lg text-green-900 truncate">{room.hostName}의 방</h4>
                    </div>
                    
                    <div className="flex items-center gap-2 mb-4 font-bold text-green-600 bg-green-50 w-fit px-3 py-1 rounded-full text-sm">
                      <span className="w-2 h-2 bg-green-500 rounded-full animate-ping"></span>
                      <span>{Object.keys(room.players || {}).length}명 대기 중</span>
                    </div>

                    <button
                      onClick={() => joinRoom(room.id)}
                      className="w-full bg-green-500 hover:bg-green-600 text-white font-black text-base py-3 rounded-xl shadow-[0_4px_0_rgb(21,128,61)] active:shadow-none active:translate-y-[4px]"
                    >
                      입장하기!
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
      
      <div className="mt-8 text-center p-6 bg-blue-50 rounded-[2.5rem] border-4 border-blue-100 shadow-sm">
        <h4 className="text-xl font-black text-blue-800 mb-2">대결 규칙 🎮</h4>
        <p className="text-blue-700 font-bold text-sm">제한시간 동안 나타나는 파리를 가장 많이 터치한 친구가 승리해요!</p>
      </div>
    </div>
  );
};

export default Lobby;
