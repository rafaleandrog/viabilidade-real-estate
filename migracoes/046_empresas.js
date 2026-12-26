// 046_empresas.js — Empresas e alocação de estudos (#1220).
//
// O schema ganha a tabela `empresas` e a coluna `estudos.empresa_id`, opcional. As duas nascem do
// `schema.json`, pelo sincronizador do SDK.
//
// Forward-only, NO-OP: nenhuma Empresa é criada e nenhum estudo existente está alocado, então a
// situação de terreno que a `045` gravou continua certa. A migração existe para carregar o degrau de
// `versao`: o guard deste repositório só aceita bump com migração nova.

export default async function ({ dados }) {
  void dados;
}
