
import React, { useState } from 'react';
import { 
  auth, 
  signInWithPopup, 
  googleProvider, 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword,
  updateProfile
} from '../firebase';
import { LogIn, UserPlus, Sparkles } from 'lucide-react';

const Login: React.FC = () => {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const handleGoogleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: any) {
      setError("구글 로그인이 취소되었거나 오류가 발생했어요.");
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      if (isRegister) {
        if (!name) {
          setError("멋진 닉네임을 입력해주세요!");
          return;
        }
        const userCred = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(userCred.user, { displayName: name });
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (err: any) {
      setError("이메일이나 비밀번호가 맞지 않아요. 다시 확인해볼까요?");
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-gradient-to-br from-green-300 via-blue-200 to-yellow-100">
      <div className="bg-white p-8 rounded-[2.5rem] shadow-2xl w-full max-w-md transform transition-all border-b-8 border-green-200">
        <div className="flex flex-col items-center mb-8">
          <div className="w-24 h-24 bg-yellow-400 rounded-full flex items-center justify-center mb-4 border-4 border-yellow-600 animate-pulse shadow-lg">
            <span className="text-5xl">🪰</span>
          </div>
          <h1 className="text-4xl font-bold text-green-700 tracking-tight text-center">파리잡기 대결!</h1>
          <p className="text-green-600 font-bold mt-2 text-lg">"누가 더 많이 잡을까?"</p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 text-red-500 rounded-2xl text-sm font-bold border-2 border-red-200 text-center animate-shake">
            {error}
          </div>
        )}

        <form onSubmit={handleEmailAuth} className="space-y-5">
          {isRegister && (
            <div>
              <label className="block text-green-700 text-sm font-bold mb-1 ml-2">닉네임</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-5 py-3 rounded-2xl border-4 border-green-100 focus:border-green-400 focus:outline-none transition-all font-bold text-lg"
                placeholder="예: 파리사냥꾼"
              />
            </div>
          )}
          <div>
            <label className="block text-green-700 text-sm font-bold mb-1 ml-2">이메일 주소</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-5 py-3 rounded-2xl border-4 border-green-100 focus:border-green-400 focus:outline-none transition-all font-bold text-lg"
              placeholder="id@example.com"
              required
            />
          </div>
          <div>
            <label className="block text-green-700 text-sm font-bold mb-1 ml-2">비밀번호</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-5 py-3 rounded-2xl border-4 border-green-100 focus:border-green-400 focus:outline-none transition-all font-bold text-lg"
              placeholder="••••••••"
              required
            />
          </div>

          <button
            type="submit"
            className="w-full bg-green-500 hover:bg-green-600 text-white font-black text-xl py-4 rounded-2xl transition-all shadow-[0_6px_0_rgb(21,128,61)] active:shadow-none active:translate-y-[6px] flex items-center justify-center gap-2"
          >
            {isRegister ? <Sparkles size={24} /> : <LogIn size={24} />}
            {isRegister ? '가입하고 시작하기!' : '로그인하고 대결하기!'}
          </button>
        </form>

        <div className="mt-8 relative">
          <div className="absolute inset-0 flex items-center"><span className="w-full border-t-2 border-gray-100"></span></div>
          <div className="relative flex justify-center text-sm font-bold uppercase"><span className="bg-white px-4 text-gray-300">또는</span></div>
        </div>

        <div className="mt-6">
          <button
            onClick={handleGoogleLogin}
            className="w-full bg-white border-4 border-blue-50 hover:bg-blue-50 text-blue-600 font-black py-4 rounded-2xl transition-all shadow-md flex items-center justify-center gap-3 active:translate-y-[2px]"
          >
            <img src="https://www.google.com/favicon.ico" className="w-6 h-6" alt="Google" />
            구글로 쉽고 빠르게!
          </button>
        </div>

        <div className="mt-8 text-center">
          <button
            onClick={() => setIsRegister(!isRegister)}
            className="text-green-600 hover:text-green-800 font-black transition-colors underline decoration-2 underline-offset-4"
          >
            {isRegister ? '이미 아이디가 있나요? 로그인하기' : '처음인가요? 아이디 만들기'}
          </button>
        </div>
      </div>
      
      <p className="mt-8 text-green-800 opacity-40 text-sm font-bold">
        © 2024 파리잡기 대결 컴퍼니
      </p>
    </div>
  );
};

export default Login;
