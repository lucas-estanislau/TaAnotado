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

  for (const fiado of fiados) {
    const valor = Number(fiado.amount_cents)
    const abatimento = Math.min(valor, pagamentos)

    pagamentos -= abatimento

    const restante = valor - abatimento

    saldo += restante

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