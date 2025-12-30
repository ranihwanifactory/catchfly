
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { db, ref, set, push, onValue, signOut, auth } from '../firebase';
import { UserState, Room } from '../types';
import { LogOut, Plus, Play, User, Users, Trophy } from 'lucide-react';

interface LobbyProps {
  user: UserState;
}

const Lobby: React.FC<LobbyProps> = ({ user }) => {
  const [rooms, setRooms] = useState<Room[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    const roomsRef = ref(db, 'rooms');
    const unsubscribe = onValue(roomsRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const roomList = Object.keys(data).map((id) => ({
          ...data[id],
          id,
        })).filter(room => room.status === 'waiting');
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
    <div className="p-6 max-w-4xl mx-auto">
      <header className="flex items-center justify-between mb-8 bg-white p-5 rounded-[2rem] shadow-xl border-4 border-green-100">
        <div className="flex items-center gap-4">
          <div className="relative">
            <img src={user.photoURL || ''} alt="프로필" className="w-14 h-14 rounded-full border-4 border-green-400 shadow-sm" />
            <div className="absolute -bottom-1 -right-1 bg-green-500 w-5 h-5 rounded-full border-2 border-white shadow-sm"></div>
          </div>
          <div>
            <h2 className="text-2xl font-black text-green-700 leading-tight">{user.displayName}님, 어서와요!</h2>
            <p className="text-sm text-green-500 font-bold">지금 파리 사냥 준비 중 🎯</p>
          </div>
        </div>
        <button
          onClick={() => signOut(auth)}
          className="p-3 bg-red-50 text-red-500 rounded-2xl hover:bg-red-100 transition-all border-2 border-red-100 shadow-sm active:translate-y-[2px]"
          title="로그아웃"
        >
          <LogOut size={24} />
        </button>
      </header>

      <main>
        <div className="flex flex-col md:flex-row gap-8">
          {/* 방 만들기 섹션 */}
          <div className="md:w-1/3">
            <button
              onClick={createRoom}
              className="w-full aspect-square md:aspect-auto md:h-72 bg-yellow-400 hover:bg-yellow-500 text-yellow-900 rounded-[3rem] shadow-[0_10px_0_rgb(202,138,4)] flex flex-col items-center justify-center gap-4 transition-all transform active:translate-y-[10px] active:shadow-none border-4 border-yellow-200 group"
            >
              <div className="bg-white p-5 rounded-3xl group-hover:rotate-12 transition-transform shadow-inner">
                <Plus size={56} strokeWidth={3} />
              </div>
              <span className="text-3xl font-black">대결 방 만들기</span>
              <p className="text-base font-bold opacity-80">친구들을 초대해보세요!</p>
            </button>
          </div>

          {/* 방 목록 섹션 */}
          <div className="md:w-2/3">
            <div className="flex items-center gap-2 mb-6">
              <Users className="text-green-600" size={32} />
              <h3 className="text-3xl font-black text-green-800 tracking-tighter">대기 중인 방 ({rooms.length})</h3>
            </div>

            {rooms.length === 0 ? (
              <div className="bg-white p-16 rounded-[3rem] shadow-inner border-4 border-dashed border-green-100 text-center">
                <div className="text-6xl mb-4">📭</div>
                <p className="text-green-400 font-black text-xl mb-2">아직 만들어진 방이 없어요!</p>
                <p className="text-green-300 font-bold">왼쪽 버튼을 눌러 먼저 방을 만들어보세요!</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {rooms.map((room) => (
                  <div
                    key={room.id}
                    className="bg-white p-6 rounded-[2.5rem] shadow-lg border-4 border-green-50 hover:border-green-300 transition-all group relative overflow-hidden"
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex items-center gap-3">
                        <div className="bg-blue-100 p-2 rounded-xl text-blue-600 shadow-sm">
                          <User size={24} />
                        </div>
                        <h4 className="font-black text-xl text-green-900 truncate max-w-[140px]">
                          {room.hostName}의 방
                        </h4>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2 mb-6 font-bold text-green-600 bg-green-50 w-fit px-3 py-1 rounded-full">
                      <span className="w-2.5 h-2.5 bg-green-500 rounded-full animate-ping"></span>
                      <span>{Object.keys(room.players || {}).length}명 대기 중</span>
                    </div>

                    <button
                      onClick={() => joinRoom(room.id)}
                      className="w-full bg-green-500 hover:bg-green-600 text-white font-black text-lg py-3 rounded-2xl flex items-center justify-center gap-2 transition-all shadow-[0_4px_0_rgb(21,128,61)] active:shadow-none active:translate-y-[4px]"
                    >
                      <Play size={20} fill="currentColor" />
                      입장하기!
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
      
      <div className="mt-12 text-center p-8 bg-blue-50 rounded-[3rem] border-4 border-blue-100 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none rotate-12">
           <Trophy size={100} />
        </div>
        <h4 className="text-2xl font-black text-blue-800 mb-4 flex items-center justify-center gap-2">
           어떻게 노나요? 🎮
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-base font-bold text-blue-700">
          <div className="bg-white p-4 rounded-3xl shadow-sm border-2 border-blue-50">
             <span className="block text-3xl mb-1">🏠</span>
             1. 방을 만들거나 들어간다!
          </div>
          <div className="bg-white p-4 rounded-3xl shadow-sm border-2 border-blue-50">
             <span className="block text-3xl mb-1">🤝</span>
             2. 친구들이 오길 기다린다!
          </div>
          <div className="bg-white p-4 rounded-3xl shadow-sm border-2 border-blue-50">
             <span className="block text-3xl mb-1">🪰</span>
             3. 30초 동안 파리를 광클한다!
          </div>
        </div>
      </div>
    </div>
  );
};

export default Lobby;
