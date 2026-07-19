export interface Morador {
  unidade: string; // Chave principal de busca (Ex: 1605A)
  nomes: string;
  whatsapp: string;
  vinculo: 'Proprietário' | 'Inquilino' | 'Dependente' | 'Funcionário do Lar';
  status: 'Ativo' | 'Inativo';
}

export interface Entregador {
  nome: string;
  documento: string;
  transportadora: string;
}

export interface REDiario {
  id: string; // Ex: RE-01, RE-02
  data: string; // YYYY-MM-DD
  entregadorNome: string;
  documento: string;
  transportadora: string;
  quantidade: number; // QTD pacotes
  timestamp: string; // Data e Hora do registro
}

export interface Encomenda {
  id: string; // Ex: ENC-101
  reId: string; // Vínculo com a RE-XX
  nomeDestinatario: string; // Nome ou dados da etiqueta
  unidade: string;
  rastreioNF: string; // Código de rastreio ou número da nota fiscal
  fotoUrl: string; // Link da foto no Google Drive ou base64 local
  status: 'Pendente' | 'Entregue';
  dataRegistro: string;
  porteiroRegistro: string;
  
  // Informações de Baixa (Entrega)
  quemRetirou?: string;
  fotoRetiradaUrl?: string; // Comprovante de retirada
  dataRetirada?: string;
  porteiroRetirada?: string;
}
