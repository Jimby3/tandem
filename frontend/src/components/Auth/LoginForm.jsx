import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { login, register, clearAuthError } from '../../store/slices/authSlice';

export default function LoginForm() {
  const dispatch = useDispatch();
  const { loading, error } = useSelector((state) => state.auth);
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [isRegister, setIsRegister] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isRegister) {
      dispatch(register({ username, pin }));
    } else {
      dispatch(login({ username, pin }));
    }
  };

  const toggleMode = () => {
    setIsRegister(!isRegister);
    dispatch(clearAuthError());
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-20 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="absolute bottom-0 left-0 h-72 w-72 rounded-full bg-green-600/15 blur-3xl" />
        <div className="absolute bottom-10 right-0 h-72 w-72 rounded-full bg-lime-500/10 blur-3xl" />
      </div>

      <div className="panel relative w-full max-w-md p-7">
        <div className="mb-7 text-center">
          <p className="mb-2 text-xs uppercase tracking-[0.28em] text-emerald-300/80">Dual Operating System</p>
          <h1 className="text-5xl font-black tracking-tight text-emerald-100">Tandem</h1>
          <p className="mt-2 text-sm text-slate-300">
            {isRegister ? 'Build your new shared ritual space' : 'Welcome back — your partnership HQ is waiting'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="username" className="field-label">
              Username
            </label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              className="field-input"
              placeholder="username"
            />
          </div>

          <div>
            <label htmlFor="pin" className="field-label">
              PIN
            </label>
            <input
              id="pin"
              type="password"
              inputMode="numeric"
              pattern="[0-9]{4,6}"
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              required
              className="field-input text-center text-2xl tracking-[0.5em]"
              placeholder="----"
            />
            <p className="mt-1 text-xs text-slate-500">4-6 digits</p>
          </div>

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-950/60 px-4 py-3 text-sm text-red-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || pin.length < 4}
            className="btn-primary w-full py-3"
          >
            {loading ? 'Please wait...' : isRegister ? 'Create Account' : 'Log In'}
          </button>

          <button
            type="button"
            onClick={toggleMode}
            className="w-full text-center text-sm text-slate-400 transition hover:text-emerald-300"
          >
            {isRegister ? 'Already have an account? Log in' : "Don't have an account? Register"}
          </button>
        </form>
      </div>
    </div>
  );
}
