/**
 * doacaoService.ts
 *
 * Gerencia eventos e o Pix relacionados às doações do SantsTV.
 */

/** Pix "copia e cola" (BR Code estático) do desenvolvedor: a doação é direta, sem intermediário. */
export const PIX_COPIA_E_COLA = ''; // Pix do SantsTV a configurar (o Pix do desenvolvedor do Saimo foi removido)
export const PIX_FAVORECIDO = 'SantsTV';
export const TEXTO_PIX_DIRETO = 'Doação via Pix do SantsTV — chave a configurar.';
export const EVENTO_ABRIR_DOACAO = 'saimo-abrir-modal-doacao';

/**
 * Abre o modal de doações a partir de qualquer ponto do aplicativo
 * (como o botão 'Apoiar o projeto' na tela de Ajustes).
 */
export function abrirModalDoacao(): void {
  window.dispatchEvent(new CustomEvent(EVENTO_ABRIR_DOACAO));
}
