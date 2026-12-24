import { MIN_PASSWORD_LENGTH } from '../../shared';

export interface PasswordProblem {
  field: 'password' | 'repeated';
  text: string;
}

export function newPasswordProblem(password: string, repeated: string): PasswordProblem | null {
  if (password.length < MIN_PASSWORD_LENGTH) return { field: 'password', text: `Hasło musi mieć co najmniej ${MIN_PASSWORD_LENGTH} znaków.` };
  if (password !== repeated) return { field: 'repeated', text: 'Hasła są różne.' };
  return null;
}
