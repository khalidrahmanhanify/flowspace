import {
  AuthCallbackPage,
  ForgotPasswordPage,
  LoginPage,
  ResetPasswordPage,
  SignupPage,
} from './pages';

export default function AuthPages({
  page,
}: {
  page: 'login' | 'signup' | 'forgot' | 'reset' | 'callback';
}) {
  switch (page) {
    case 'login':
      return <LoginPage />;
    case 'signup':
      return <SignupPage />;
    case 'forgot':
      return <ForgotPasswordPage />;
    case 'reset':
      return <ResetPasswordPage />;
    case 'callback':
      return <AuthCallbackPage />;
  }
}
