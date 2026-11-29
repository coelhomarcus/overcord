/** What the confirmation for removing or promoting a member says, wherever it is asked. */
export const MEMBER_ACTION_TEXT = {
  kick: {
    label: 'Expulsar',
    title: (name: string) => `Expulsar ${name}`,
    description: 'A pessoa sai do servidor e só volta com um novo convite.',
  },
  ban: {
    label: 'Banir',
    title: (name: string) => `Banir ${name}`,
    description: 'A pessoa sai do servidor e não pode voltar, nem por link, até o banimento ser revogado.',
  },
  transfer: {
    label: 'Transferir posse',
    title: (name: string) => `Transferir ${name}`,
    description: 'Essa pessoa vira dona do servidor e você deixa de ser.',
  },
} as const;
