// Codes returned by the auth server when a Google sign-in or an e-mail link fails (?error=...).
export function signInErrorMessage(code: string): string {
  const clean = code.replace(/[^\w-]/g, "").slice(0, 60);
  if (clean === "access_denied") return "";
  // The Google account is refused when the same e-mail already has an unverified password account.
  if (clean === "account_not_linked" || clean === "unable_to_link_account") return `Já existe uma conta com senha neste e-mail. Entre com ela abaixo ou toque em “Esqueci minha senha”. (código: ${clean})`;
  if (/^(state_|please_restart)/.test(clean)) return `O login com o Google foi interrompido ou demorou demais. Toque em “Continuar com o Google” de novo, sem trocar de navegador. (código: ${clean})`;
  if (/token|expired/i.test(clean)) return "Este link expirou ou já foi usado. Peça um novo ou entre com sua conta.";
  return `Não foi possível entrar com o Google. Tente de novo ou use seu e-mail. (código: ${clean || "desconhecido"})`;
}
