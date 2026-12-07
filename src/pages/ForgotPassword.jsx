
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function ForgotPassword() {
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [mensagem, setMensagem] = useState(null)
  const [carregando, setCarregando] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()

    const emailFormatado = email.trim()

    if (!emailFormatado || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailFormatado)) {
      setMensagem({
        tipo: 'erro',
        texto: 'Digite um e-mail válido.',
      })
      return
    }

    setCarregando(true)
    setMensagem(null)

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(
        emailFormatado,
        {
          redirectTo: `${window.location.origin}/reset-password`,
        }
      )

      if (error) throw error

      setMensagem({
        tipo: 'sucesso',
        texto: 'Se esse e-mail estiver cadastrado, você receberá um link para redefinir sua senha. Verifique também a caixa de spam.',
      })
    } catch (error) {
      console.error('Erro ao solicitar recuperação de senha:', error)

      setMensagem({
        tipo: 'erro',
        texto: 'Não foi possível enviar o e-mail. Tente novamente.',
      })
    } finally {
      setCarregando(false)
    }
  }

  return (
    <div className="w-full px-4 pt-7 pb-8">
      <div className="mx-auto mb-3 grid h-[72px] w-[72px] place-items-center rounded-[20px] bg-gradient-to-br from-blue-600 to-violet-600 shadow-[0_6px_16px_rgba(37,99,235,0.3)]">
        <svg
          width="36"
          height="36"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#fff"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m3 7 9 6 9-6" />
        </svg>
      </div>

      <header className="text-center">
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-slate-900">
          Recuperar senha
        </h1>

        <p className="mt-1 mb-7 text-sm text-slate-500">
          Informe seu e-mail para receber o link de recuperação.
        </p>
      </header>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
        <form onSubmit={handleSubmit} className="flex flex-col" noValidate>
          <label
            htmlFor="email-recovery"
            className="mb-1.5 block text-sm font-semibold text-slate-900"
          >
            E-mail cadastrado
          </label>

          <input
            id="email-recovery"
            type="email"
            placeholder="dono@mercearia.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              setMensagem(null)
            }}
            className="h-12 w-full rounded-xl border-[1.5px] border-slate-300 bg-white px-3.5 text-base font-medium text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
          />

          {mensagem && (
            <p
              role="status"
              className={`mt-4 rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                mensagem.tipo === 'erro'
                  ? 'bg-red-50 text-red-700'
                  : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              {mensagem.texto}
            </p>
          )}

          <button
            type="submit"
            disabled={carregando}
            className="mt-5 h-[52px] w-full cursor-pointer rounded-xl bg-blue-600 text-base font-bold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {carregando ? 'ENVIANDO...' : 'ENVIAR LINK DE RECUPERAÇÃO'}
          </button>

          <button
            type="button"
            onClick={() => navigate('/login')}
            className="mt-[18px] cursor-pointer text-center text-sm font-bold text-violet-600 hover:underline"
          >
            Voltar para o login
          </button>
        </form>
      </section>
    </div>
  )
}