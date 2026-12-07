import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, UserPlus } from 'lucide-react'
import { supabase } from '../lib/supabase'

const LIMITE_OBSERVACOES = 300

function formatarTelefone(valor) {
  const numeros = valor.replace(/\D/g, '').slice(0, 11)

  if (!numeros.length) return ''

  if (numeros.length <= 2) {
    return `(${numeros}`
  }

  if (numeros.length <= 7) {
    return `(${numeros.slice(0, 2)}) ${numeros.slice(2)}`
  }

  return `(${numeros.slice(0, 2)}) ${numeros.slice(2, 7)}-${numeros.slice(7)}`
}

// Formata o valor digitado como moeda brasileira
function formatarMoeda(valor) {
  const numeros = String(valor).replace(/\D/g, '')

  if (!numeros) return ''

  const valorNumerico = Number(numeros) / 100

  return valorNumerico.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

// Converte o valor formatado para número
function converterMoedaParaNumero(valor) {
  const numeros = String(valor).replace(/\D/g, '')

  if (!numeros) return 0

  return Number(numeros) / 100
}

export default function CustomerForm() {
  const navigate = useNavigate()
  const { id } = useParams()
  const isEdicao = Boolean(id)

  const [nome, setNome] = useState('')
  const [telefone, setTelefone] = useState('')
  const [maxAvailable, setMaxAvailable] = useState('')
  const [observacoes, setObservacoes] = useState('')

  const [erroNome, setErroNome] = useState('')
  const [erroTelefone, setErroTelefone] = useState('')
  const [erroMaxAvailable, setErroMaxAvailable] = useState('')
  const [erroGeral, setErroGeral] = useState('')

  const [carregando, setCarregando] = useState(isEdicao)
  const [salvando, setSalvando] = useState(false)

  // Busca os dados do cliente no Supabase para edição
  useEffect(() => {
    if (!isEdicao) return

    let ativo = true

    async function carregarCliente() {
      setCarregando(true)

      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser()

        if (userError || !user) {
          throw new Error('Usuário não autenticado.')
        }

        const { data, error } = await supabase
          .from('customers')
          .select('id, name, phone, notes, max_available')
          .eq('id', id)
          .eq('owner_id', user.id)
          .single()

        if (error) throw error

        if (ativo) {
          setNome(data.name || '')
          setTelefone(formatarTelefone(data.phone || ''))

          setMaxAvailable(
            data.max_available == null
              ? ''
              : Number(data.max_available).toLocaleString('pt-BR', {
                  style: 'currency',
                  currency: 'BRL',
                })
          )

          setObservacoes((data.notes || '').slice(0, LIMITE_OBSERVACOES))
        }
      } catch (err) {
        console.error('Erro ao carregar cliente:', err)

        if (ativo) {
          setErroGeral(err?.message || 'Não foi possível carregar o cliente.')
        }
      } finally {
        if (ativo) setCarregando(false)
      }
    }

    carregarCliente()

    return () => {
      ativo = false
    }
  }, [id, isEdicao])

  async function handleSalvar(e) {
    e.preventDefault()

    if (!nome.trim()) {
      setErroNome('O nome completo é obrigatório.')
      return
    }

    setErroNome('')
    setErroTelefone('')
    setErroMaxAvailable('')
    setErroGeral('')

    // Valida o limite máximo disponível
    if (!maxAvailable.trim()) {
      setErroMaxAvailable('O limite máximo disponível é obrigatório.')
      return
    }

    const numerosTelefone = telefone.replace(/\D/g, '')

    if (numerosTelefone && !/^[1-9]\d9\d{8}$/.test(numerosTelefone)) {
      setErroTelefone('Informe um número de celular válido com DDD.')
      return
    }

    setSalvando(true)

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser()

      if (userError || !user) {
        throw new Error('Usuário não autenticado.')
      }

      const observacoesLimpa = observacoes.trim().slice(0, LIMITE_OBSERVACOES)

      // Converte o limite formatado para número
      const limiteNumerico = converterMoedaParaNumero(maxAvailable)

      // Dados utilizados tanto na criação quanto na edição
      const dadosCliente = {
        name: nome.trim(),
        phone: numerosTelefone || null,
        notes: observacoesLimpa || null,
        max_available: limiteNumerico,
      }

      if (isEdicao) {
        // Atualiza os dados do cliente, incluindo o limite máximo
        const { data, error } = await supabase
          .from('customers')
          .update(dadosCliente)
          .eq('id', id)
          .eq('owner_id', user.id)
          .select('id')
          .single()

        if (error) throw error

        if (!data) {
          throw new Error('Cliente não encontrado ou sem permissão para editar.')
        }

        navigate(`/customers/${data.id}`)
      } else {
        // Cadastra um novo cliente
        const { data, error } = await supabase
          .from('customers')
          .insert({
            ...dadosCliente,
            owner_id: user.id,
          })
          .select('id')
          .single()

        if (error) throw error

        navigate(`/customers/${data.id}`)
      }
    } catch (err) {
      console.error('Erro ao salvar cliente:', err)
      setErroGeral(err?.message || 'Não foi possível salvar o cliente.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="w-full px-4 pt-7 pb-8">
      {/* Botão de voltar */}
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="mb-6 flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-500 hover:text-slate-700"
      >
        <ArrowLeft size={20} />
        Voltar
      </button>

      {/* Ícone */}
      <div className="mx-auto mb-3 grid h-[72px] w-[72px] place-items-center rounded-[20px] bg-gradient-to-br from-blue-600 to-violet-600 shadow-[0_6px_16px_rgba(37,99,235,0.3)]">
        <UserPlus size={36} className="text-white" />
      </div>

      {/* Cabeçalho */}
      <header className="text-center">
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-slate-900">
          {isEdicao ? 'Editar cliente' : 'Novo cliente'}
        </h1>

        <p className="mt-1 mb-7 text-sm text-slate-500">
          {isEdicao
            ? 'Atualize os dados cadastrais do seu cliente.'
            : 'Cadastre um cliente para controlar suas compras fiadas.'}
        </p>
      </header>

      {/* Formulário */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <form noValidate onSubmit={handleSalvar} className="flex flex-col">
          {erroGeral && (
            <div
              role="alert"
              className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-600"
            >
              {erroGeral}
            </div>
          )}

          {/* Nome completo */}
          <label
            htmlFor="name"
            className="mb-1.5 mt-3.5 block text-sm font-semibold text-slate-900"
          >
            Nome completo <span className="text-red-500">*</span>
          </label>

          <input
            id="name"
            type="text"
            disabled={carregando || salvando}
            value={nome}
            onChange={(e) => {
              setNome(e.target.value)
              if (erroNome) setErroNome('')
            }}
            placeholder="Digite o nome do cliente"
            aria-required="true"
            aria-invalid={!!erroNome}
            className={`h-12 w-full rounded-xl border-[1.5px] bg-white px-3.5 text-base font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none ${
              erroNome
                ? 'border-red-500'
                : 'border-slate-300 focus:border-blue-600'
            }`}
          />

          {erroNome && (
            <p id="erro-nome" role="alert" className="mt-1 text-sm text-red-500">
              {erroNome}
            </p>
          )}

          {/* Telefone */}
          <label
            htmlFor="phone"
            className="mt-3.5 mb-1.5 block text-sm font-semibold text-slate-900"
          >
            Telefone/WhatsApp
            <span className="font-medium text-slate-500"> (opcional)</span>
          </label>

          <input
            id="phone"
            type="tel"
            inputMode="numeric"
            disabled={carregando || salvando}
            placeholder="(84) 99999-9999"
            value={telefone}
            onChange={(e) => {
              setTelefone(formatarTelefone(e.target.value))
              if (erroTelefone) setErroTelefone('')
            }}
            maxLength={15}
            aria-invalid={!!erroTelefone}
            className={`h-12 w-full rounded-xl border-[1.5px] bg-white px-3.5 text-base font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none ${
              erroTelefone
                ? 'border-red-500'
                : 'border-slate-300 focus:border-blue-600'
            }`}
          />

          {erroTelefone && (
            <p role="alert" className="mt-1 text-sm text-red-500">
              {erroTelefone}
            </p>
          )}

          {/* Limite máximo disponível */}
          <label
            htmlFor="maxAvailable"
            className="mt-3.5 mb-1.5 block text-sm font-semibold text-slate-900"
          >
            Limite máximo disponível
            <span className="text-red-500"> *</span>
          </label>

          <input
            id="maxAvailable"
            type="text"
            inputMode="numeric"
            required
            disabled={carregando || salvando}
            placeholder="R$ 0,00"
            value={maxAvailable}
            onChange={(e) => {
              setMaxAvailable(formatarMoeda(e.target.value))
              if (erroMaxAvailable) setErroMaxAvailable('')
            }}
            aria-required="true"
            aria-invalid={!!erroMaxAvailable}
            className={`h-12 w-full rounded-xl border-[1.5px] bg-white px-3.5 text-base font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none ${
              erroMaxAvailable
                ? 'border-red-500'
                : 'border-slate-300 focus:border-blue-600'
            }`}
          />

          {erroMaxAvailable && (
            <p role="alert" className="mt-1 text-sm text-red-500">
              {erroMaxAvailable}
            </p>
          )}

          <p className="mt-1 text-xs text-slate-500">
            Defina o valor máximo que esse cliente pode comprar fiado.
          </p>

          {/* Observações */}
          <label
            htmlFor="notes"
            className="mt-3.5 mb-1.5 block text-sm font-semibold text-slate-900"
          >
            Observações
            <span className="font-medium text-slate-500"> (opcional)</span>
          </label>

          <textarea
            id="notes"
            rows={4}
            disabled={carregando || salvando}
            placeholder="Adicione alguma observação"
            value={observacoes}
            maxLength={LIMITE_OBSERVACOES}
            onChange={(e) => setObservacoes(e.target.value)}
            className="w-full rounded-xl border-[1.5px] border-slate-300 bg-white px-3.5 py-2.5 text-base font-medium text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
          />

          <p className="mt-1 text-right text-xs font-medium text-slate-500 tabular-nums">
            {observacoes.length}/{LIMITE_OBSERVACOES}
          </p>

          {/* Botão de salvar */}
          <button
            type="submit"
            disabled={carregando || salvando}
            className="mt-5 h-[52px] w-full cursor-pointer rounded-xl bg-blue-600 text-base font-bold text-white transition-colors hover:bg-blue-700 active:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {carregando
              ? 'CARREGANDO...'
              : salvando
                ? 'SALVANDO...'
                : isEdicao
                  ? 'SALVAR ALTERAÇÕES'
                  : 'SALVAR CLIENTE'}
          </button>

          {/* Botão de cancelar */}
          <button
            type="button"
            onClick={() => navigate(-1)}
            disabled={salvando}
            className="mt-[18px] cursor-pointer text-center text-sm font-semibold text-slate-500 hover:text-slate-700"
          >
            Cancelar
          </button>
        </form>
      </section>
    </div>
  )
}