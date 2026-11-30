/** What the form holds, kept by the auth screen so "Corrigir e-mail" on the confirmation step comes back to it filled. */
export interface RegisterDraft { email: string; username: string; password: string; code: string }

export const EMPTY_REGISTER_DRAFT: RegisterDraft = { email: '', username: '', password: '', code: '' };
