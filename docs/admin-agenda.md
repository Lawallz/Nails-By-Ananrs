# Agenda administrativa

- Calendário mensal: clique em um dia para ver clientes e bloqueios; alterne para a lista do mês.
- Edite serviço, data, horário, nome e WhatsApp. O banco valida conflitos e atualiza a disponibilidade pública na mesma transação.
- Ao trocar o serviço, o preço é atualizado para o valor do catálogo. Ao apenas reagendar, o valor original é mantido.
- **Confirmar pelo WhatsApp** abre a conversa da cliente com serviço, data, horário e endereço. A administradora revisa e envia; abrir o link não registra entrega nem confirmação de leitura.
- Bloqueie um dia inteiro ou um intervalo. Se houver cliente no período, reagende antes. Desbloquear libera o período para novos agendamentos.
- A cliente escolhe a data clicando no calendário, de amanhã até 60 dias à frente. Domingos são folga em todos os meses. Início dos atendimentos das 9h às 19h, almoço das 13h30 às 14h30 e 30 minutos reservados após cada atendimento (o intervalo também termina antes do almoço).
- A administradora pode consultar os meses da agenda e criar agendamentos a partir de hoje. Agendamentos antigos não são apagados.
- Resumo mensal mostra quantidade e valor agendado, sem representar pagamentos recebidos.
- O catálogo agora aceita descrição breve, exibida nos detalhes do serviço no celular.

## Validação

`npm run lint` e `npm run build`.

`tests/admin-agenda.sql`: integração transacional com rollback, cobrindo edição, troca de serviço, sincronização dos horários, conflitos, domingos, bloqueios parciais/integral e permissões. Não envia mensagens às clientes.

A migração usa a mesma administradora já autorizada nas políticas existentes. Disponibilidade pública contém somente datas e horários; nomes e telefones continuam restritos.


## Dashboard e relatórios

O dashboard possui filtro mensal independente do calendário da agenda. Apresenta total de agendamentos, valor agendado, ticket médio e dias com agendamentos, com referência ao mês anterior inteiro. Inclui ranking de serviços, distribuição por dia da semana e horário de início, tabela completa de serviços e detalhamento diário.

Os indicadores usam a data do atendimento e o preço registrado no agendamento, incluindo datas futuras. Não são indicadores de faturamento recebido, atendimentos concluídos ou ocupação da agenda. Exclusões removem os registros do relatório. Meses ainda em andamento podem mudar; a comparação não é ajustada por dias decorridos.

O botão **Baixar relatório CSV** exporta dados agregados para Excel, com separador ponto e vírgula, valores decimais em português e codificação UTF-8. Inclui a média de agendamentos por ocorrência de cada dia da semana no mês. Não exporta nomes nem telefones de clientes. Células de texto são protegidas contra interpretação como fórmulas.

A consulta usa as permissões administrativas existentes e pagina os resultados para evitar cortes pelo limite de linhas da API. Mudanças na agenda atualizam o dashboard. Erros de consulta são exibidos, sem transformar falhas em indicadores zerados.

Teste dos cálculos e da exportação: `node --import tsx --test tests/booking-analytics.test.ts`.

## Status, histórico e financeiro

- Status: agendado, confirmado, concluído, cancelado e falta. A atualização é manual; abrir o WhatsApp não comprova envio nem altera o status.
- Cancelar exige motivo e libera o horário sem apagar o atendimento. Falta também libera o horário. Reativação está sujeita à data permitida e à disponibilidade. Não é possível marcar conclusão ou falta em uma data futura.
- A exclusão administrativa foi retirada. Atendimentos encerrados podem originar uma **Nova manutenção**, com serviço e contato preenchidos e nova data a escolher. Pagamentos e status não são copiados.
- **Histórico da cliente** consulta todos os meses pelo WhatsApp normalizado, com paginação. Números compartilhados podem reunir nomes diferentes; confira a cliente. Observações pertencem ao atendimento e permanecem no histórico.
- **Agenda semanal** mostra os intervalos ocupados conforme a duração reservada, bloqueios e folgas, inclusive na virada de mês. Clique em um horário livre para preencher uma nova reserva. A disponibilidade final depende da duração e é validada no banco.
- **Pagamentos** registra sinal, pagamento e estorno, com data, forma e observação. Saldo = preço registrado menos recebimentos líquidos. Não aceita recebimento acima do saldo nem estorno acima do recebido. Cancelamento não implica devolução automática.
- Lançamentos financeiros são preservados. Para corrigir um recebimento, registre estorno e depois o recebimento correto. Estornos exigem motivo e data igual ou posterior ao último lançamento.
- Relatórios de agenda usam a data do atendimento; cancelamentos e faltas aparecem nas taxas mas saem da previsão e das pendências. Financeiro usa a data real informada no lançamento, podendo aparecer em um mês diferente do atendimento.
- Agendamentos anteriores continuam **agendados**, sem pagamentos registrados. A administradora deve preencher os status e recebimentos históricos que quiser contabilizar. Não foram inferidos pagamentos ou conclusões.

Testes de banco: `tests/booking-operations.sql` e `tests/admin-agenda.sql`, ambos com rollback das fixtures. As novas tabelas financeiras usam RLS exclusiva da administradora; o site público não tem acesso ao histórico, às observações ou aos pagamentos.

## Contas, clientes e selos

- Agendar pelo site exige conta (Google ou e-mail e senha). A API recusa reservas sem sessão válida; a conta vem sempre da sessão verificada.
- A escolha de serviço, data e horário fica guardada no aparelho por até uma hora durante o login, sem dados pessoais. Na volta, o horário é conferido de novo.
- O Google bloqueia login dentro do navegador do Instagram, Facebook e TikTok: ali o site oferece só e-mail e orienta a abrir no Safari ou Chrome.
- **Clientes** (painel) lista as contas do Neon Auth (`neon_auth."user"`) com WhatsApp, agendamentos e selos. Somente a administradora acessa. Se essa tabela ficar indisponível, mostra apenas quem já agendou com a conta.
- Cada atendimento **concluído** e vinculado a uma conta vale um selo. O total é calculado dos agendamentos, então corrigir o status corrige os selos. O prêmio do cartão completo ainda não é automático.
- Agendamentos criados manualmente pela Ana só contam selo quando vêm de **Nova manutenção** de uma cliente com conta.
