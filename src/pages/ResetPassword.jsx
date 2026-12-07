
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

const MINIMO_SENHA = 6

export default function ResetPassword() {
  const navigate = useNavigate()

  const [senha, setSenha] = useState('')
  const [confirmarSenha, setConfirmarSenha] = useState('')
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const [mensagem, setMensagem] = useState(null)
  const [carregando, setCarregando] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()

    if (senha.length < MINIMO_SENHA) {
      setMensagem({
        tipo: 'erro',
        texto: `A senha deve ter pelo menos ${MINIMO_SENHA} caracteres.`,
      })
      return
    }

    if (senha !== confirmarSenha) {
      setMensagem({
        tipo: 'erro',
        texto: 'As senhas não coincidem.',
      })
      return
    }

    setCarregando(true)
    setMensagem(null)

    try {
      const { error } = await supabase.auth.updateUser({
        password: senha,
      })

      if (error) throw error

      setMensagem({
        tipo: 'sucesso',
        texto: 'Senha alterada com sucesso! Redirecionando para o login...',
      })

      await supabase.auth.signOut()
      navigate('/login', { replace: true })
    } catch (error) {
      console.error('Erro ao redefinir senha:', error)

      setMensagem({
        tipo: 'erro',
        texto: 'Não foi possível alterar sua senha. Solicite um novo link de recuperação.',
      })
    } finally {
      setCarregando(false)
    }
  }

  return (
    <div className="w-full px-4 pt-7 pb-8">
      <header className="mb-7 text-center">
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-slate-900">
          Nova senha
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Escolha uma nova senha para sua conta.
        </p>
      </header>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
        <form onSubmit={handleSubmit} className="flex flex-col" noValidate>
          <label
            htmlFor="nova-senha"
            className="mb-1.5 block text-sm font-semibold text-slate-900"
          >
            Nova senha
          </label>

          <input
            id="nova-senha"
            type={mostrarSenha ? 'text' : 'password'}
            value={senha}
            onChange={(e) => {
              setSenha(e.target.value)
              setMensagem(null)
            }}
            placeholder="Mínimo de 6 caracteres"
            className="h-12 w-full rounded-xl border-[1.5px] border-slate-300 bg-white px-3.5 text-base focus:border-blue-600 focus:outline-none"
          />

          <label
            htmlFor="confirmar-senha"
            className="mb-1.5 mt-3.5 block text-sm font-semibold text-slate-900"
          >
            Confirmar nova senha
          </label>

          <input
            id="confirmar-senha"
            type={mostrarSenha ? 'text' : 'password'}
            value={confirmarSenha}
            onChange={(e) => {
              setConfirmarSenha(e.target.value)
              setMensagem(null)
            }}
            placeholder="Digite a senha novamente"
            className="h-12 w-full rounded-xl border-[1.5px] border-slate-300 bg-white px-3.5 text-base focus:border-blue-600 focus:outline-none"
          />

          <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={mostrarSenha}
              onChange={(e) => setMostrarSenha(e.target.checked)}
              className="h-4 w-4 accent-blue-600"
            />
            Mostrar senhas
          </label>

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
            {carregando ? 'SALVANDO...' : 'ALTERAR SENHA'}
          </button>
        </form>
      </section>
    </div>
  )
}