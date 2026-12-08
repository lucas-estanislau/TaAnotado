import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, History } from 'lucide-react'
import {
  getTotalReceivable,
  getPeriodMetrics,
  getPeriodRangeSaoPaulo,
} from '../services/metricsService'

const GRANULARIDADES = [
  { id: 'day', label: 'Dia', sufixo: 'no Dia', anterior: 'no dia anterior' },
  { id: 'week', label: 'Semana', sufixo: 'na Semana', anterior: 'na semana anterior' },
  { id: 'month', label: 'Mês', sufixo: 'no Mês', anterior: 'no mês anterior' },
]

export default function Metrics() {
  const [granularity, setGranularity] = useState('month')
  const [offset, setOffset] = useState(0)
  const [totalReceivable, setTotalReceivable] = useState(0)
  const [dadosPeriodo, setDadosPeriodo] = useState({
    lancado: 0,
    recebido: 0,
  })
  const [dadosPeriodoAnterior, setDadosPeriodoAnterior] = useState({
    lancado: 0,
    recebido: 0,
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let ativo = true

    async function carregarSaldoTotal() {
      try {
        const saldo = await getTotalReceivable()
        if (ativo) setTotalReceivable(saldo)
      } catch (error) {
        console.error('Erro ao carregar saldo total:', error)
      }
    }

    carregarSaldoTotal()

    return () => {
      ativo = false
    }
  }, [])

  useEffect(() => {
    let ativo = true

    async function carregarMetricasPeriodo() {
      setLoading(true)

      const atualRange = getPeriodRangeSaoPaulo(granularity, offset)
      const anteriorRange = getPeriodRangeSaoPaulo(granularity, offset - 1)

      try {
        const [metricas, metricasAnteriores] = await Promise.all([
          getPeriodMetrics(atualRange.inicioIso, atualRange.fimIso),
          getPeriodMetrics(anteriorRange.inicioIso, anteriorRange.fimIso),
        ])

        if (ativo) {
          setDadosPeriodo(metricas)
          setDadosPeriodoAnterior(metricasAnteriores)
        }
      } catch (error) {
        console.error('Erro ao carregar métricas:', error)
      } finally {
        if (ativo) setLoading(false)
      }
    }

    carregarMetricasPeriodo()

    return () => {
      ativo = false
    }
  }, [granularity, offset])

  const formatBRL = (valor) =>
    valor.toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    })

  const configGranularidade =
    GRANULARIDADES.find(g => g.id === granularity) || GRANULARIDADES[2]

  const formatarVariacao = (atual, anterior) => {
    if (anterior === 0) {
      return atual === 0
        ? `Sem movimentação ${configGranularidade.anterior}`
        : `Novo movimento em relação ${granularity === 'week' ? 'à semana anterior' : granularity === 'day' ? 'ao dia anterior' : 'ao mês anterior'}`
    }

    const variacao = ((atual - anterior) / anterior) * 100
    const sinal = variacao > 0 ? '+' : ''

    return `${sinal}${variacao.toFixed(1).replace('.', ',')}% em relação ${granularity === 'week' ? 'à semana anterior' : granularity === 'day' ? 'ao dia anterior' : 'ao mês anterior'}`
  }

  const { label: labelPeriodo } = getPeriodRangeSaoPaulo(granularity, offset)

  function handleTrocarGranularidade(nova) {
    setGranularity(nova)
    setOffset(0)
  }

  return (
    <div>
      <header className="bg-white border-b border-slate-200 px-4 h-14 flex items-center sticky top-0 z-10">
        <h1 className="font-bold text-lg text-slate-900">
          Métricas
        </h1>
      </header>

      <div className="p-4 space-y-4">
        {/* Seletor Dia / Semana / Mês */}
        <div className="bg-slate-100 rounded-xl p-1 grid grid-cols-3 gap-1">
          {GRANULARIDADES.map(item => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleTrocarGranularidade(item.id)}
              className={`h-9 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                granularity === item.id
                  ? 'bg-white text-blue-600 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Navegador de período */}
        <div className="bg-white rounded-xl border border-slate-200 p-2 flex items-center justify-between shadow-xs">
          <button
            type="button"
            onClick={() => setOffset(o => o - 1)}
            aria-label="Período anterior"
            className="p-2 text-blue-600 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <span className="font-bold text-sm text-blue-600 capitalize text-center">
            {labelPeriodo}
          </span>

          <button
            type="button"
            disabled={offset >= 0}
            onClick={() => setOffset(o => Math.min(0, o + 1))}
            aria-label="Próximo período"
            className="p-2 text-blue-600 disabled:text-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {loading ? (
          <p className="text-center text-sm text-slate-400 py-6">
            Carregando métricas...
          </p>
        ) : (
          <>
            {/* Total recebido */}
            <div className="bg-white rounded-xl border-l-4 border-l-emerald-600 border border-slate-200 p-4 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Recebido {configGranularidade.sufixo}
              </p>

              <p className="text-2xl font-bold text-emerald-600 mt-1 tabular-nums">
                {formatBRL(dadosPeriodo.recebido)}
              </p>

              <span className="inline-block mt-2 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                {formatarVariacao(
                  dadosPeriodo.recebido,
                  dadosPeriodoAnterior.recebido
                )}
              </span>
            </div>

            {/* Total lançado */}
            <div className="bg-white rounded-xl border-l-4 border-l-blue-600 border border-slate-200 p-4 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Lançado (Fiado {configGranularidade.sufixo})
              </p>

              <p className="text-2xl font-bold text-blue-600 mt-1 tabular-nums">
                {formatBRL(dadosPeriodo.lancado)}
              </p>

              <span className="inline-block mt-2 px-2 py-0.5 rounded-full bg-blue-100 text-slate-700 text-[11px] font-bold">
                {formatarVariacao(
                  dadosPeriodo.lancado,
                  dadosPeriodoAnterior.lancado
                )}
              </span>
            </div>

            {/* Saldo atual */}
            <div className="bg-white rounded-xl border-l-4 border-l-red-600 border border-slate-200 p-4 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Saldo Total a Receber (Atual)
              </p>

              <p className="text-2xl font-bold text-red-600 mt-1 tabular-nums">
                {formatBRL(totalReceivable)}
              </p>

              <span className="inline-block mt-2 px-2 py-0.5 rounded-full bg-red-100 text-slate-700 text-[11px] font-bold">
                  Soma de todos os clientes em aberto
              </span>
            </div>

            <Link
              to="/transactions"
              className="w-full h-12 rounded-xl bg-white border-[1.5px] border-blue-600 text-blue-600 font-bold text-sm hover:bg-blue-50 transition-colors flex items-center justify-center gap-2"
            >
              <History className="w-4 h-4" />
              <span>Ver histórico de transações</span>
            </Link>
          </>
        )}
      </div>
    </div>
  )
}
