/**
 * Documento OpenAPI 3.1 da API do PetLembra, servido em
 * `GET /api/v1/openapi.json`. É um índice fiel das rotas (método, caminho,
 * resumo, autenticação e parâmetros). Os corpos de requisição e resposta têm o
 * schema completos em `@petlembra/shared` (Zod); aqui eles aparecem como objetos
 * genéricos com a referência do schema, ver PENDENCIAS.md.
 */

const ERRO_JSON = {
  'application/json': { schema: { $ref: '#/components/schemas/Erro' } }
}

function jsonRef(ref: string) {
  return { 'application/json': { schema: { $ref: ref } } }
}

/** Resposta de erro padrão compartilhada por todas as operações. */
const ERRO = { description: 'Erro no formato { erro: { codigo, mensagem, detalhes } }', content: ERRO_JSON }

/** Corpo descrito de forma genérica, apontando para o schema Zod de origem. */
function corpoGenerico(schema: string, descricao?: string) {
  return {
    required: true,
    description: descricao ?? `Campos definidos por ${schema} (@petlembra/shared).`,
    content: { 'application/json': { schema: { type: 'object', additionalProperties: true } } }
  }
}

function resposta(descricao: string, ref?: string) {
  const entrada: Record<string, unknown> = { description: descricao }
  if (ref) entrada.content = jsonRef(ref)
  return entrada
}

/** Segurança da sessão por cookie (aplicada às rotas de loja). */
const SESSAO = [{ cookieSessao: [] }]
/** Segurança do administrador da plataforma (mesmo cookie, perfil conferido). */
const ADMIN = [{ cookieSessao: [] }]

function parametroId() {
  return [
    { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }
  ]
}

const RESP_401 = { '401': resposta('Sessão ausente ou inválida', '#/components/schemas/Erro') }
const RESP_403 = { '403': resposta('Sem permissão', '#/components/schemas/Erro') }
const RESP_422 = { '422': resposta('Dados inválidos', '#/components/schemas/Erro') }

export const openapi = {
  openapi: '3.1.0',
  info: {
    title: 'PetLembra API',
    version: 'v1',
    description:
      'API do PetLembra (SaaS de lembrete de recompra para pet shops). Autenticação por ' +
      'cookie de sessão HttpOnly. Todas as respostas de erro seguem o formato ' +
      '{ erro: { codigo, mensagem, detalhes } }.'
  },
  servers: [{ url: '/api/v1', description: 'API v1' }],
  tags: [
    { name: 'Sistema' },
    { name: 'Acesso' },
    { name: 'Loja' },
    { name: 'Equipe' },
    { name: 'Tutores' },
    { name: 'Animais' },
    { name: 'Produtos' },
    { name: 'Eventos' },
    { name: 'Contatos' },
    { name: 'Fila' },
    { name: 'Modelos de mensagem' },
    { name: 'Importação' },
    { name: 'Relatórios' },
    { name: 'Assinaturas' },
    { name: 'Plataforma' },
    { name: 'LGPD' }
  ],
  paths: {
    '/saude': {
      get: {
        tags: ['Sistema'],
        summary: 'Estado da API',
        responses: { '200': resposta('API no ar') }
      }
    },

    '/auth/cadastro': {
      post: {
        tags: ['Acesso'],
        summary: 'Cria a loja, o usuário dono e inicia a sessão',
        requestBody: corpoGenerico('CadastroLojaSchema'),
        responses: { '201': resposta('Loja criada', '#/components/schemas/SessaoResposta'), ...RESP_422, '409': resposta('E-mail já cadastrado', '#/components/schemas/Erro') }
      }
    },
    '/auth/login': {
      post: {
        tags: ['Acesso'],
        summary: 'Autentica e inicia a sessão',
        requestBody: corpoGenerico('LoginSchema'),
        responses: { '200': resposta('Sessão iniciada', '#/components/schemas/SessaoResposta'), '401': resposta('Credenciais inválidas', '#/components/schemas/Erro'), ...RESP_422 }
      }
    },
    '/auth/sair': {
      post: {
        tags: ['Acesso'],
        summary: 'Encerra a sessão (limpa o cookie)',
        responses: { '200': resposta('Sessão encerrada') }
      }
    },
    '/auth/sessao': {
      get: {
        tags: ['Acesso'],
        summary: 'Sessão atual',
        security: SESSAO,
        responses: { '200': resposta('Sessão ativa', '#/components/schemas/SessaoResposta'), ...RESP_401, ...RESP_403 }
      }
    },
    '/auth/recuperar-senha': {
      post: {
        tags: ['Acesso'],
        summary: 'Gera token de recuperação (resposta sempre igual)',
        requestBody: corpoGenerico('RecuperarSenhaSchema'),
        responses: { '200': resposta('Mensagem padrão'), ...RESP_422 }
      }
    },
    '/auth/redefinir-senha': {
      post: {
        tags: ['Acesso'],
        summary: 'Troca a senha com um token de uso único',
        requestBody: corpoGenerico('RedefinirSenhaSchema'),
        responses: { '200': resposta('Senha redefinida'), '400': resposta('Token inválido ou expirado', '#/components/schemas/Erro'), ...RESP_422 }
      }
    },
    '/auth/convite': {
      post: {
        tags: ['Acesso'],
        summary: 'Aceita um convite e inicia a sessão',
        requestBody: corpoGenerico('AceitarConviteSchema'),
        responses: { '201': resposta('Usuário criado', '#/components/schemas/SessaoResposta'), '400': resposta('Convite inválido ou expirado', '#/components/schemas/Erro'), ...RESP_422 }
      }
    },

    '/lojas/atual': {
      get: {
        tags: ['Loja'],
        summary: 'Dados da loja da sessão',
        security: SESSAO,
        responses: { '200': resposta('Loja', '#/components/schemas/Loja'), ...RESP_401, ...RESP_403 }
      },
      patch: {
        tags: ['Loja'],
        summary: 'Atualiza dados, antecedência e cores da loja',
        security: SESSAO,
        requestBody: corpoGenerico('AtualizarLojaSchema'),
        responses: { '200': resposta('Loja atualizada', '#/components/schemas/Loja'), ...RESP_401, ...RESP_403, ...RESP_422 }
      }
    },
    '/lojas/atual/logo': {
      post: {
        tags: ['Loja'],
        summary: 'Envia o logo (PNG, JPEG ou WebP até 2 MB)',
        security: SESSAO,
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: { logo: { type: 'string', format: 'binary' } },
                required: ['logo']
              }
            }
          }
        },
        responses: { '200': resposta('URL pública do logo', '#/components/schemas/RespostaLogo'), ...RESP_401, ...RESP_403 }
      },
      get: {
        tags: ['Loja'],
        summary: 'Baixa o logo atual da loja',
        security: SESSAO,
        responses: { '200': resposta('Imagem'), '404': resposta('Sem logo', '#/components/schemas/Erro'), ...RESP_401, ...RESP_403 }
      }
    },

    '/usuarios': {
      get: {
        tags: ['Equipe'],
        summary: 'Lista a equipe da loja',
        security: SESSAO,
        responses: { '200': resposta('Usuários'), ...RESP_401, ...RESP_403 }
      }
    },
    '/usuarios/convites': {
      get: {
        tags: ['Equipe'],
        summary: 'Lista os convites da loja',
        security: SESSAO,
        responses: { '200': resposta('Convites'), ...RESP_401, ...RESP_403 }
      },
      post: {
        tags: ['Equipe'],
        summary: 'Cria um convite de atendente (somente dono)',
        security: SESSAO,
        requestBody: corpoGenerico('CriarConviteSchema'),
        responses: { '201': resposta('Convite criado'), ...RESP_401, ...RESP_403, ...RESP_422 }
      }
    },

    '/tutores': {
      get: {
        tags: ['Tutores'],
        summary: 'Lista tutores (busca e paginação até 100)',
        security: SESSAO,
        parameters: [
          { name: 'busca', in: 'query', schema: { type: 'string' } },
          { name: 'pagina', in: 'query', schema: { type: 'integer', minimum: 1 } },
          { name: 'porPagina', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100 } }
        ],
        responses: { '200': resposta('Tutores'), ...RESP_401, ...RESP_403 }
      },
      post: {
        tags: ['Tutores'],
        summary: 'Cadastra um tutor',
        security: SESSAO,
        requestBody: corpoGenerico('CriarTutorSchema'),
        responses: { '201': resposta('Tutor criado'), ...RESP_401, ...RESP_403, ...RESP_422 }
      }
    },
    '/tutores/{id}': {
      get: {
        tags: ['Tutores'],
        summary: 'Ficha do tutor',
        security: SESSAO,
        parameters: parametroId(),
        responses: { '200': resposta('Tutor'), '404': resposta('Não encontrado', '#/components/schemas/Erro'), ...RESP_401, ...RESP_403 }
      },
      patch: {
        tags: ['Tutores'],
        summary: 'Atualiza um tutor',
        security: SESSAO,
        parameters: parametroId(),
        requestBody: corpoGenerico('AtualizarTutorSchema'),
        responses: { '200': resposta('Tutor atualizado'), ...RESP_401, ...RESP_403, ...RESP_422 }
      }
    },

    '/animais': {
      get: {
        tags: ['Animais'],
        summary: 'Lista animais',
        security: SESSAO,
        parameters: [
          { name: 'tutorId', in: 'query', schema: { type: 'string', format: 'uuid' } },
          { name: 'busca', in: 'query', schema: { type: 'string' } }
        ],
        responses: { '200': resposta('Animais'), ...RESP_401, ...RESP_403 }
      },
      post: {
        tags: ['Animais'],
        summary: 'Cadastra um animal',
        security: SESSAO,
        requestBody: corpoGenerico('CriarAnimalSchema'),
        responses: { '201': resposta('Animal criado'), ...RESP_401, ...RESP_403, ...RESP_422 }
      }
    },
    '/animais/{id}': {
      get: {
        tags: ['Animais'],
        summary: 'Ficha do animal (plaquetas e linha do tempo)',
        security: SESSAO,
        parameters: parametroId(),
        responses: { '200': resposta('Animal'), '404': resposta('Não encontrado', '#/components/schemas/Erro'), ...RESP_401, ...RESP_403 }
      },
      patch: {
        tags: ['Animais'],
        summary: 'Atualiza um animal',
        security: SESSAO,
        parameters: parametroId(),
        requestBody: corpoGenerico('AtualizarAnimalSchema'),
        responses: { '200': resposta('Animal atualizado'), ...RESP_401, ...RESP_403, ...RESP_422 }
      }
    },

    '/produtos': {
      get: {
        tags: ['Produtos'],
        summary: 'Lista produtos',
        security: SESSAO,
        responses: { '200': resposta('Produtos'), ...RESP_401, ...RESP_403 }
      },
      post: {
        tags: ['Produtos'],
        summary: 'Cadastra um produto (tipo racao ou padrao)',
        security: SESSAO,
        requestBody: corpoGenerico('CriarProdutoSchema'),
        responses: { '201': resposta('Produto criado'), ...RESP_401, ...RESP_403, ...RESP_422 }
      }
    },
    '/produtos/{id}': {
      patch: {
        tags: ['Produtos'],
        summary: 'Atualiza um produto',
        security: SESSAO,
        parameters: parametroId(),
        requestBody: corpoGenerico('AtualizarProdutoSchema'),
        responses: { '200': resposta('Produto atualizado'), ...RESP_401, ...RESP_403, ...RESP_422 }
      }
    },

    '/eventos': {
      post: {
        tags: ['Eventos'],
        summary: 'Registra compra ou aplicação (Idempotency-Key)',
        security: SESSAO,
        parameters: [
          { name: 'Idempotency-Key', in: 'header', required: true, schema: { type: 'string' } }
        ],
        requestBody: corpoGenerico('RegistrarEventoSchema'),
        responses: { '201': resposta('Evento registrado'), ...RESP_401, ...RESP_403, ...RESP_422 }
      }
    },
    '/eventos/correcao': {
      post: {
        tags: ['Eventos'],
        summary: 'Corrige um evento (novo registro, sem apagar)',
        security: SESSAO,
        requestBody: corpoGenerico('CorrigirEventoSchema'),
        responses: { '201': resposta('Correção registrada'), ...RESP_401, ...RESP_403, ...RESP_422 }
      }
    },
    '/eventos/estorno': {
      post: {
        tags: ['Eventos'],
        summary: 'Estorna um evento (novo registro, sem apagar)',
        security: SESSAO,
        requestBody: corpoGenerico('EstornarEventoSchema'),
        responses: { '201': resposta('Estorno registrado'), ...RESP_401, ...RESP_403, ...RESP_422 }
      }
    },

    '/contatos': {
      get: {
        tags: ['Contatos'],
        summary: 'Histórico de contatos de um ciclo',
        security: SESSAO,
        parameters: [
          { name: 'cicloId', in: 'query', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: { '200': resposta('Contatos'), ...RESP_401, ...RESP_403, ...RESP_422 }
      },
      post: {
        tags: ['Contatos'],
        summary: 'Registra o resultado de um contato',
        security: SESSAO,
        requestBody: corpoGenerico('RegistrarContatoSchema'),
        responses: { '201': resposta('Contato registrado'), ...RESP_401, ...RESP_403, ...RESP_422 }
      }
    },
    '/contatos/whatsapp': {
      post: {
        tags: ['Contatos'],
        summary: 'Gera o link wa.me com a mensagem',
        security: SESSAO,
        requestBody: corpoGenerico('GerarLinkWhatsappSchema'),
        responses: { '200': resposta('Link do WhatsApp', '#/components/schemas/RespostaLinkWhatsapp'), ...RESP_401, ...RESP_403, ...RESP_422 }
      }
    },

    '/fila': {
      get: {
        tags: ['Fila'],
        summary: 'Fila do dia e régua da semana',
        security: SESSAO,
        responses: { '200': resposta('Fila'), ...RESP_401, ...RESP_403 }
      }
    },

    '/modelos-mensagem': {
      get: {
        tags: ['Modelos de mensagem'],
        summary: 'Lista os modelos de mensagem',
        security: SESSAO,
        responses: { '200': resposta('Modelos'), ...RESP_401, ...RESP_403 }
      },
      post: {
        tags: ['Modelos de mensagem'],
        summary: 'Cria um modelo de mensagem (somente dono)',
        security: SESSAO,
        requestBody: corpoGenerico('CriarModeloMensagemSchema'),
        responses: { '201': resposta('Modelo criado'), ...RESP_401, ...RESP_403, ...RESP_422 }
      }
    },

    '/importacao/previa': {
      post: {
        tags: ['Importação'],
        summary: 'Prévia da importação de CSV (erro por linha)',
        security: SESSAO,
        requestBody: corpoGenerico('PreviaImportacaoSchema'),
        responses: { '200': resposta('Prévia', '#/components/schemas/PreviaImportacao'), ...RESP_401, ...RESP_403, ...RESP_422 }
      }
    },
    '/importacao/confirmar': {
      post: {
        tags: ['Importação'],
        summary: 'Confirma a importação (Idempotency-Key)',
        security: SESSAO,
        parameters: [
          { name: 'Idempotency-Key', in: 'header', required: true, schema: { type: 'string' } }
        ],
        requestBody: corpoGenerico('ConfirmarImportacaoSchema'),
        responses: { '201': resposta('Importação concluída', '#/components/schemas/ResultadoImportacao'), ...RESP_401, ...RESP_403, ...RESP_422 }
      }
    },

    '/relatorios/resumo': {
      get: {
        tags: ['Relatórios'],
        summary: 'Avisados, voltaram e taxa no período',
        security: SESSAO,
        parameters: [
          { name: 'de', in: 'query', schema: { type: 'string', format: 'date' } },
          { name: 'ate', in: 'query', schema: { type: 'string', format: 'date' } }
        ],
        responses: { '200': resposta('Resumo'), ...RESP_401, ...RESP_403, ...RESP_422 }
      }
    },

    '/assinaturas/atual': {
      get: {
        tags: ['Assinaturas'],
        summary: 'Assinatura da loja (404 quando não há)',
        security: SESSAO,
        responses: { '200': resposta('Assinatura', '#/components/schemas/Assinatura'), '404': resposta('Sem assinatura', '#/components/schemas/Erro'), ...RESP_401, ...RESP_403 }
      }
    },
    '/assinaturas/escolher': {
      post: {
        tags: ['Assinaturas'],
        summary: 'Escolhe ou troca o plano (somente dono)',
        security: SESSAO,
        requestBody: corpoGenerico('EscolherPlanoSchema'),
        responses: { '200': resposta('Assinatura', '#/components/schemas/Assinatura'), ...RESP_401, ...RESP_403, ...RESP_422 }
      }
    },
    '/assinaturas/webhook': {
      post: {
        tags: ['Assinaturas'],
        summary: 'Webhook do Asaas (autenticado por asaas-access-token, idempotente)',
        parameters: [
          { name: 'asaas-access-token', in: 'header', required: true, schema: { type: 'string' } }
        ],
        requestBody: corpoGenerico('WebhookAsaasSchema'),
        responses: { '200': resposta('Evento recebido'), '401': resposta('Token inválido', '#/components/schemas/Erro') }
      }
    },

    '/plataforma/lojas': {
      get: {
        tags: ['Plataforma'],
        summary: 'Lista as lojas da plataforma',
        security: ADMIN,
        responses: { '200': resposta('Lojas', '#/components/schemas/ListaLojasPlataforma'), ...RESP_401 }
      }
    },
    '/plataforma/lojas/{id}/bloquear': {
      post: {
        tags: ['Plataforma'],
        summary: 'Bloqueia o acesso de uma loja',
        security: ADMIN,
        parameters: parametroId(),
        requestBody: corpoGenerico('BloquearLojaSchema'),
        responses: { '200': resposta('Loja bloqueada', '#/components/schemas/LojaPlataforma'), '404': resposta('Não encontrada', '#/components/schemas/Erro'), ...RESP_401 }
      }
    },
    '/plataforma/lojas/{id}/desbloquear': {
      post: {
        tags: ['Plataforma'],
        summary: 'Reativa o acesso de uma loja',
        security: ADMIN,
        parameters: parametroId(),
        responses: { '200': resposta('Loja reativada', '#/components/schemas/LojaPlataforma'), '404': resposta('Não encontrada', '#/components/schemas/Erro'), ...RESP_401 }
      }
    },

    '/lgpd/exportar': {
      post: {
        tags: ['LGPD'],
        summary: 'Exporta os dados pessoais do tutor em JSON',
        security: SESSAO,
        requestBody: corpoGenerico('ExportarLgpdSchema'),
        responses: { '200': resposta('Exportação', '#/components/schemas/ExportacaoLgpd'), ...RESP_401, ...RESP_403, ...RESP_422 }
      }
    },
    '/lgpd/parar': {
      post: {
        tags: ['LGPD'],
        summary: 'Marca o tutor para parar de receber contato',
        security: SESSAO,
        requestBody: corpoGenerico('PararContatoLgpdSchema'),
        responses: { '200': resposta('Tutor atualizado'), ...RESP_401, ...RESP_403, ...RESP_422 }
      }
    },
    '/lgpd/excluir': {
      post: {
        tags: ['LGPD'],
        summary: 'Exclui os dados pessoais do tutor',
        security: SESSAO,
        requestBody: corpoGenerico('ExcluirDadosPessoaisSchema'),
        responses: { '200': resposta('Dados excluídos'), ...RESP_401, ...RESP_403, ...RESP_422 }
      }
    }
  },
  components: {
    securitySchemes: {
      cookieSessao: {
        type: 'apiKey',
        in: 'cookie',
        name: 'petlembra_sessao',
        description: 'JWT da sessão (HttpOnly, Secure em produção, SameSite=Lax).'
      }
    },
    schemas: {
      Erro: {
        type: 'object',
        required: ['erro'],
        properties: {
          erro: {
            type: 'object',
            required: ['codigo', 'mensagem'],
            properties: {
              codigo: { type: 'string', example: 'VALIDACAO' },
              mensagem: { type: 'string', example: 'Dados inválidos.' },
              detalhes: {
                description: 'Detalhes opcionais (ex.: { campos: { email: "..." } }).',
                nullable: true
              }
            }
          }
        }
      },
      SessaoResposta: {
        type: 'object',
        required: ['usuario', 'loja'],
        properties: {
          usuario: { $ref: '#/components/schemas/Usuario' },
          loja: { oneOf: [{ $ref: '#/components/schemas/Loja' }, { type: 'null' }] }
        }
      },
      Usuario: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          lojaId: { type: 'string', format: 'uuid' },
          nome: { type: 'string' },
          email: { type: 'string', format: 'email' },
          perfil: { type: 'string', enum: ['dono', 'atendente', 'admin_plataforma'] },
          ativo: { type: 'boolean' }
        }
      },
      Loja: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          nome: { type: 'string' },
          cnpj: { type: 'string', nullable: true },
          telefone: { type: 'string', nullable: true },
          email: { type: 'string', format: 'email', nullable: true },
          antecedenciaDias: { type: 'integer', minimum: 1, maximum: 30 },
          corBase: { type: 'string', example: '#12382b' },
          corAcao: { type: 'string', example: '#c8f04b' },
          logoUrl: { type: 'string', format: 'uri', nullable: true },
          status: { type: 'string', enum: ['ativa', 'bloqueada', 'cancelada'] }
        }
      },
      RespostaLogo: {
        type: 'object',
        required: ['logoUrl'],
        properties: { logoUrl: { type: 'string', format: 'uri' } }
      },
      RespostaLinkWhatsapp: {
        type: 'object',
        required: ['link'],
        properties: { link: { type: 'string', format: 'uri' } }
      },
      Assinatura: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          lojaId: { type: 'string', format: 'uuid' },
          plano: { type: 'string', enum: ['essencial', 'pro'] },
          status: { type: 'string', enum: ['teste', 'ativa', 'inadimplente', 'cancelada'] },
          valorCentavos: { type: 'integer' },
          trialAte: { type: 'string', format: 'date', nullable: true },
          proximoVencimento: { type: 'string', format: 'date', nullable: true }
        }
      },
      LojaPlataforma: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          nome: { type: 'string' },
          status: { type: 'string', enum: ['ativa', 'bloqueada', 'cancelada'] },
          assinatura: { type: 'string', enum: ['teste', 'ativa', 'inadimplente', 'cancelada'], nullable: true },
          criadoEm: { type: 'string', format: 'date-time' }
        }
      },
      ListaLojasPlataforma: {
        type: 'object',
        required: ['lojas'],
        properties: {
          lojas: { type: 'array', items: { $ref: '#/components/schemas/LojaPlataforma' } }
        }
      },
      PreviaImportacao: { type: 'object', additionalProperties: true },
      ResultadoImportacao: { type: 'object', additionalProperties: true },
      ExportacaoLgpd: { type: 'object', additionalProperties: true }
    }
  }
}
