import { useState, useEffect } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import {
  getTotalReceivable,
  getMonthlyMetrics,
} from '../services/metricsService'

export default function Metrics() {
  const [indiceMes, setIndiceMes] = useState(1)
  const [totalReceivable, setTotalReceivable] = useState(0)
  const [dadosMes, setDadosMes] = useState({
    lancado: 0,
    recebido: 0,
  })
  const [dadosMesAnterior, setDadosMesAnterior] = useState({
    lancado: 0,
    recebido: 0,
  })
  const [loading, setLoading] = useState(true)

  const hoje = new Date()

  // Mês anterior e mês atual
  const MESES = [
    new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1),
    new Date(hoje.getFullYear(), hoje.getMonth(), 1),
  ]

  const mesSelecionado = MESES[indiceMes]
  const mesAnterior = new Date(
    mesSelecionado.getFullYear(),
    mesSelecionado.getMonth() - 1,
    1
  )

  useEffect(() => {
    async function carregarDados() {
      setLoading(true)

      try {
        const [saldo, metricas, metricasAnteriores] = await Promise.all([
          getTotalReceivable(),
          getMonthlyMetrics(
            mesSelecionado.getFullYear(),
            mesSelecionado.getMonth() + 1
          ),
          getMonthlyMetrics(
            mesAnterior.getFullYear(),
            mesAnterior.getMonth() + 1
          ),
        ])

        setTotalReceivable(saldo)
        setDadosMes(metricas)
        setDadosMesAnterior(metricasAnteriores)
      } catch (error) {
        console.error('Erro ao carregar métricas:', error)
      } finally {
        setLoading(false)
      }
    }

    carregarDados()
  }, [indiceMes])

  const formatBRL = (valor) =>
    valor.toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    })

  const formatarVariacao = (atual, anterior) => {
    if (anterior === 0) {
      return atual === 0
        ? 'Sem movimentação no mês anterior'
        : 'Novo movimento em relação ao mês anterior'
    }

    const variacao = ((atual - anterior) / anterior) * 100
    const sinal = variacao > 0 ? '+' : ''

    return `${sinal}${variacao.toFixed(1).replace('.', ',')}% em relação ao mês anterior`
  }

  const labelMes = mesSelecionado.toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric',
  })

  return (
    <div>
      <header className="bg-white border-b border-slate-200 px-4 h-14 flex items-center sticky top-0 z-10">
        <h1 className="font-bold text-lg text-slate-900">
          Métricas
        </h1>
      </header>

      <div className="p-4 space-y-4">
        {/* Seletor de mês */}
        <div className="bg-white rounded-xl border border-slate-200 p-2 flex items-center justify-between shadow-xs">
          <button
            type="button"
            disabled={indiceMes === 0}
            onClick={() => setIndiceMes(i => Math.max(0, i - 1))}
            className="p-2 text-blue-600 disabled:text-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <span className="font-bold text-sm text-blue-600 capitalize">
            {labelMes}
          </span>

          <button
            type="button"
            disabled={indiceMes === MESES.length - 1}
            onClick={() => setIndiceMes(i => Math.min(MESES.length - 1, i + 1))}
            className="p-2 text-blue-600 disabled:text-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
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
                Total Recebido no Mês
              </p>

              <p className="text-2xl font-bold text-emerald-600 mt-1 tabular-nums">
                {formatBRL(dadosMes.recebido)}
              </p>

              <span className="inline-block mt-2 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                {formatarVariacao(
                  dadosMes.recebido,
                  dadosMesAnterior.recebido
                )}
              </span>
            </div>

            {/* Total lançado */}
            <div className="bg-white rounded-xl border-l-4 border-l-blue-600 border border-slate-200 p-4 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Lançado (Fiado no Mês)
              </p>

              <p className="text-2xl font-bold text-blue-600 mt-1 tabular-nums">
                {formatBRL(dadosMes.lancado)}
              </p>

              <span className="inline-block mt-2 px-2 py-0.5 rounded-full bg-blue-100 text-slate-700 text-[11px] font-bold">
                {formatarVariacao(
                  dadosMes.lancado,
                  dadosMesAnterior.lancado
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
          </>
        )}
      </div>
    </div>
  )
}
