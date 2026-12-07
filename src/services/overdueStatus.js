export function calcularSituacao(transacoes) {
  const hoje = new Date().toLocaleDateString('sv-SE', {
    timeZone: 'America/Fortaleza',
  })

  const ativas = transacoes.filter(
    t => t.status === 'active'
  )

  const fiados = ativas
    .filter(t => t.type === 'debt')
    .sort(
      (a, b) =>
        new Date(a.created_at) - new Date(b.created_at)
    )

  let pagamentos = ativas
    .filter(t => t.type === 'payment')
    .reduce(
      (acc, t) => acc + Number(t.amount_cents),
      0
    )

  let saldo = 0
  let atrasado = 0
  let noPrazo = 0
  let semVencimento = 0
  let proximoVencimento = null
  let vencimentoMaisAntigo = null
  let quantidadeAtrasados = 0

  for (const fiado of fiados) {
    const valor = Number(fiado.amount_cents)
    const abatimento = Math.min(valor, pagamentos)

    pagamentos -= abatimento

    const restante = valor - abatimento

    saldo += restante
    if (restante > 0 && fiado.expires_at) {
      const vencimento = fiado.expires_at

      if (vencimento < hoje) {
        quantidadeAtrasados++

        if (
          !vencimentoMaisAntigo ||
          vencimento < vencimentoMaisAntigo
        ) {
          vencimentoMaisAntigo = vencimento
        }
      } else {
        if (
          !proximoVencimento ||
          vencimento < proximoVencimento
        ) {
          proximoVencimento = vencimento
        }
      }
    }

    if (!fiado.expires_at) {
      semVencimento += restante
    } else if (fiado.expires_at < hoje) {
      atrasado += restante
    } else {
      noPrazo += restante
    }
  }

  return {
    saldo,
    atrasado,
    noPrazo,
    semVencimento,
    proximoVencimento,
    vencimentoMaisAntigo,
    quantidadeAtrasados,
    status:
        saldo === 0
          ? 'pago'
          : atrasado > 0
            ? 'atrasado'
            : semVencimento > 0
              ? 'sem_vencimento'
              : 'em_aberto',
    }
}