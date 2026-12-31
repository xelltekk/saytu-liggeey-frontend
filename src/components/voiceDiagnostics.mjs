export function microphoneError(error, phase) {
  if (phase==='module') return 'Module de capture audio indisponible. Rechargez la page puis réessayez.'
  if (phase==='context') return 'Le navigateur ne démarre pas le son. Réactivez le son de cet onglet puis relancez la dictée.'
  if (phase==='capture') return 'Capture audio interrompue. Vérifiez le micro sélectionné puis relancez la dictée.'
  switch(error?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Accès au micro refusé. Autorisez le microphone pour ce site dans le navigateur et dans les paramètres de confidentialité du système.'
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'Aucun microphone détecté. Branchez un micro ou activez la redirection du microphone si vous utilisez un bureau à distance.'
    case 'NotReadableError':
    case 'TrackStartError':
    case 'AbortError':
      return 'Microphone occupé ou inaccessible. Fermez les autres applications audio et vérifiez l’entrée son du système.'
    case 'OverconstrainedError':
      return 'Microphone incompatible avec les réglages audio. Choisissez une autre entrée dans les paramètres du navigateur.'
    default:
      return 'Impossible d’ouvrir le micro. Vérifiez l’entrée audio ou essayez un autre navigateur. Vous pouvez aussi écrire votre demande.'
  }
}
