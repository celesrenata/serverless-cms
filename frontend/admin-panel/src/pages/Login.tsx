import { useState, FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuthContext';

export function Login() {
  const navigate = useNavigate();
  const { login, isAuthenticated, isLoading: authLoading } = useAuth();
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [showNewPasswordForm, setShowNewPasswordForm] = useState(false);
  const [validationErrors, setValidationErrors] = useState<{
    email?: string;
    password?: string;
    newPassword?: string;
    confirmPassword?: string;
  }>({});

  // Redirect if already authenticated
  if (isAuthenticated && !authLoading) {
    return <Navigate to="/dashboard" replace />;
  }

  const validateForm = (): boolean => {
    const errors: { email?: string; password?: string } = {};

    // Email validation
    if (!email) {
      errors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = 'Please enter a valid email address';
    }

    // Password validation
    if (!password) {
      errors.password = 'Password is required';
    } else if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters';
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    
    // Clear previous errors
    setError('');
    setValidationErrors({});

    // Validate form
    if (!validateForm()) {
      return;
    }

    setIsLoading(true);

    try {
      await login(email, password);
      // Redirect to dashboard on success
      navigate('/dashboard');
    } catch (err) {
      console.error('Login error:', err);
      
      // Handle different error types
      let errorMessage = 'An error occurred during login. Please try again.';
      
      if (err && typeof err === 'object') {
        const error = err as { code?: string; message?: string };
        if (error.code === 'NewPasswordRequired') {
          // Show new password form
          setShowNewPasswordForm(true);
          setError('');
          setIsLoading(false);
          return;
        } else if (error.code === 'UserNotFoundException') {
          errorMessage = 'No account found with this email address.';
        } else if (error.code === 'NotAuthorizedException') {
          errorMessage = 'Incorrect email or password.';
        } else if (error.code === 'UserNotConfirmedException') {
          errorMessage = 'Please verify your email address before logging in.';
        } else if (error.code === 'TooManyRequestsException') {
          errorMessage = 'Too many login attempts. Please try again later.';
        } else if (error.message) {
          errorMessage = error.message;
        }
      }
      
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleNewPasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    
    setError('');
    const errors: { newPassword?: string; confirmPassword?: string } = {};

    if (!newPassword) {
      errors.newPassword = 'New password is required';
    } else if (newPassword.length < 8) {
      errors.newPassword = 'Password must be at least 8 characters';
    } else if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/.test(newPassword)) {
      errors.newPassword = 'Password must include uppercase, lowercase, number, and special character';
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm your password';
    } else if (newPassword !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match';
    }

    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      return;
    }

    setIsLoading(true);

    try {
      const { AuthService } = await import('../services/auth');
      await AuthService.completeNewPassword(newPassword);
      // Password changed successfully, tokens are already stored
      // Force a full page reload to reinitialize auth state
      window.location.href = '/dashboard';
    } catch (err) {
      console.error('Password change error:', err);
      setError(err instanceof Error ? err.message : 'Failed to change password');
    } finally {
      setIsLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-theme-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-theme-primary mx-auto"></div>
          <p className="mt-4 text-theme-text-muted">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-theme-background py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8 bg-theme-surface rounded-xl shadow-lg border border-theme-border p-8">
        <div>
          <h2 className="mt-6 text-center text-3xl font-extrabold text-theme-text">
            Sign in to your account
          </h2>
          <p className="mt-2 text-center text-sm text-theme-text-muted">
            Serverless CMS Admin Panel
          </p>
        </div>
        
        {error && (
          <div className="rounded-md bg-theme-error/10 p-4">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg
                  className="h-5 w-5 text-theme-error"
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-theme-error">{error}</p>
              </div>
            </div>
          </div>
        )}

        {!showNewPasswordForm ? (
          <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
              <div className="rounded-md shadow-sm -space-y-px">
            <div>
              <label htmlFor="email" className="sr-only">
                Email address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                className={`appearance-none rounded-none relative block w-full px-3 py-2 border bg-theme-background text-theme-text ${
                  validationErrors.email
                    ? 'border-theme-error/60 text-theme-error placeholder-theme-error focus:ring-theme-error focus:border-theme-error'
                    : 'border-theme-border placeholder-theme-text-muted focus:ring-theme-primary focus:border-theme-primary'
                } rounded-t-md focus:outline-none focus:z-10 sm:text-sm`}
                placeholder="Email address"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (validationErrors.email) {
                    setValidationErrors({ ...validationErrors, email: undefined });
                  }
                }}
                disabled={isLoading}
              />
              {validationErrors.email && (
                <p className="mt-1 text-sm text-theme-error">{validationErrors.email}</p>
              )}
            </div>
            <div>
              <label htmlFor="password" className="sr-only">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                className={`appearance-none rounded-none relative block w-full px-3 py-2 border bg-theme-background text-theme-text ${
                  validationErrors.password
                    ? 'border-theme-error/60 text-theme-error placeholder-theme-error focus:ring-theme-error focus:border-theme-error'
                    : 'border-theme-border placeholder-theme-text-muted focus:ring-theme-primary focus:border-theme-primary'
                } rounded-b-md focus:outline-none focus:z-10 sm:text-sm`}
                placeholder="Password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (validationErrors.password) {
                    setValidationErrors({ ...validationErrors, password: undefined });
                  }
                }}
                disabled={isLoading}
              />
              {validationErrors.password && (
                <p className="mt-1 text-sm text-theme-error">{validationErrors.password}</p>
              )}
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={isLoading}
              className={`group relative w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-md text-theme-on-primary ${
                isLoading
                  ? 'bg-theme-primary/60 cursor-not-allowed'
                  : 'bg-theme-primary hover:bg-theme-primary-hover focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-theme-primary'
              }`}
            >
              {isLoading ? (
                <>
                  <svg
                    className="animate-spin -ml-1 mr-3 h-5 w-5 text-theme-on-primary"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    ></circle>
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    ></path>
                  </svg>
                  Signing in...
                </>
              ) : (
                'Sign in'
              )}
            </button>
          </div>
          </form>
        ) : (
          <form className="mt-8 space-y-6" onSubmit={handleNewPasswordSubmit}>
              <div className="rounded-md bg-theme-primary/10 p-4">
                <p className="text-sm text-theme-primary">
                  You must change your temporary password before continuing.
                </p>
              </div>

              <div>
                <label htmlFor="newPassword" className="block text-sm font-medium text-theme-text">
                  New Password
                </label>
                <input
                  id="newPassword"
                  name="newPassword"
                  type="password"
                  required
                  className={`mt-1 appearance-none block w-full px-3 py-2 border bg-theme-background text-theme-text ${
                    validationErrors.newPassword
                      ? 'border-theme-error/60'
                      : 'border-theme-border placeholder-theme-text-muted focus:ring-theme-primary focus:border-theme-primary'
                  } rounded-md shadow-sm focus:outline-none sm:text-sm`}
                  placeholder="Enter new password"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (validationErrors.newPassword) {
                      setValidationErrors({ ...validationErrors, newPassword: undefined });
                    }
                  }}
                  disabled={isLoading}
                />
                {validationErrors.newPassword && (
                  <p className="mt-1 text-sm text-theme-error">{validationErrors.newPassword}</p>
                )}
                <p className="mt-1 text-xs text-theme-text-muted">
                  Must be at least 8 characters with uppercase, lowercase, number, and special character
                </p>
              </div>

              <div>
                <label htmlFor="confirmPassword" className="block text-sm font-medium text-theme-text">
                  Confirm Password
                </label>
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  required
                  className={`mt-1 appearance-none block w-full px-3 py-2 border bg-theme-background text-theme-text ${
                    validationErrors.confirmPassword
                      ? 'border-theme-error/60'
                      : 'border-theme-border placeholder-theme-text-muted focus:ring-theme-primary focus:border-theme-primary'
                  } rounded-md shadow-sm focus:outline-none sm:text-sm`}
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (validationErrors.confirmPassword) {
                      setValidationErrors({ ...validationErrors, confirmPassword: undefined });
                    }
                  }}
                  disabled={isLoading}
                />
                {validationErrors.confirmPassword && (
                  <p className="mt-1 text-sm text-theme-error">{validationErrors.confirmPassword}</p>
                )}
              </div>

              <div>
                <button
                  type="submit"
                  disabled={isLoading}
                  className={`w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-md text-theme-on-primary ${
                    isLoading
                      ? 'bg-theme-primary/60 cursor-not-allowed'
                      : 'bg-theme-primary hover:bg-theme-primary-hover focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-theme-primary'
                  }`}
                >
                  {isLoading ? 'Changing Password...' : 'Change Password'}
                </button>
              </div>
          </form>
        )}
      </div>
    </div>
  );
}
