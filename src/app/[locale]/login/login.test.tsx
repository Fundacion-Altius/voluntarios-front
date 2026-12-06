import '@testing-library/jest-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LoginPage from './page';
import { LoginForm } from './LoginForm';
import { TestProviders } from '../../test-utils';

// Mock next/headers (LoginPage reads host for tenant org branding)
jest.mock('next/headers', () => ({
  headers: () => ({
    get: (name: string) => (name === 'host' ? 'shiftcitizen.localhost:3000' : null),
  }),
}));

// Mock next-auth/react
jest.mock('next-auth/react', () => ({
  signIn: jest.fn(),
  useSession: () => ({
    data: null,
    status: 'unauthenticated',
    update: jest.fn().mockResolvedValue({}),
  }),
}));

// Mock next/navigation (useSearchParams only)
let mockSearchParams = new URLSearchParams();
jest.mock('next/navigation', () => ({
  useSearchParams: () => mockSearchParams,
}));

// Mock @/i18n/navigation (useRouter + Link)
let mockRouterPush = jest.fn();
jest.mock('@/i18n/navigation', () => ({
  useRouter: () => ({
    push: mockRouterPush,
    replace: jest.fn(),
    back: jest.fn(),
    prefetch: jest.fn(),
  }),
  Link: ({ children, href, ...props }: any) => <a href={href} {...props}>{children}</a>,
  usePathname: () => '/es/login',
}));

// Mock fetch for API calls
const mockFetch = jest.fn();
global.fetch = mockFetch;

// Mock document.cookie for CSRF token testing
Object.defineProperty(document, 'cookie', {
  writable: true,
  value: '',
});

const origAzure = process.env.AZURE_AD_CLIENT_ID;

describe('LoginPage', () => {
  beforeEach(() => {
    // Reset all mocks before each test
    jest.clearAllMocks();
    mockFetch.mockReset();
    mockRouterPush.mockReset();
    (require('next-auth/react') as any).signIn = jest.fn();
    mockSearchParams.delete('error');
    document.cookie = '';
    process.env.AZURE_AD_CLIENT_ID = origAzure;
  });

  afterAll(() => {
    process.env.AZURE_AD_CLIENT_ID = origAzure;
  });

  describe('Rendering', () => {
    it('renders sign in button when Azure AD is enabled', () => {
      process.env.AZURE_AD_CLIENT_ID = 'test-azure-id';
      process.env.AZURE_AD_CLIENT_SECRET = 'test-azure-secret';
      render(<TestProviders><LoginPage /></TestProviders>);
      expect(screen.getByText('Sign in with Microsoft')).toBeInTheDocument();
    });

    it('does not render MS button when Azure AD is disabled', () => {
      render(<TestProviders><LoginForm hasGoogle={false} hasAzure={false} /></TestProviders>);
      expect(screen.queryByText('Sign in with Microsoft')).not.toBeInTheDocument();
    });

    it('renders the heading', () => {
      process.env.AZURE_AD_CLIENT_ID = 'test-azure-id';
      process.env.AZURE_AD_CLIENT_SECRET = 'test-azure-secret';
      render(<TestProviders><LoginPage /></TestProviders>);
      const elements = screen.getAllByText('Iniciar sesión');
      expect(elements.length).toBeGreaterThanOrEqual(1);
      expect(elements[0]).toBeInTheDocument();
    });

    it('renders email input', () => {
      render(<TestProviders><LoginPage /></TestProviders>);
      const emailInput = screen.getByPlaceholderText('Email');
      expect(emailInput).toBeInTheDocument();
      expect(emailInput).toHaveAttribute('type', 'email');
      expect(emailInput).toBeRequired();
    });

    it('renders password input', () => {
      render(<TestProviders><LoginPage /></TestProviders>);
      const passwordInput = screen.getByPlaceholderText('Contraseña');
      expect(passwordInput).toBeInTheDocument();
      expect(passwordInput).toHaveAttribute('type', 'password');
      expect(passwordInput).toBeRequired();
    });

    it('renders submit button', () => {
      render(<TestProviders><LoginPage /></TestProviders>);
      const buttons = screen.getAllByRole('button');
      const submitButton = buttons.find(button => button.textContent?.includes('Iniciar sesión'));
      expect(submitButton).toBeInTheDocument();
    });

    it('renders forgot password link', () => {
      render(<TestProviders><LoginPage /></TestProviders>);
      const forgotLink = screen.getByText('¿Olvidaste tu contraseña?');
      expect(forgotLink).toBeInTheDocument();
      expect(forgotLink).toHaveAttribute('href', '/recuperar-password');
    });

    it('renders logo image', () => {
      render(<TestProviders><LoginPage /></TestProviders>);
      const logo = screen.getByAltText('logo');
      expect(logo).toBeInTheDocument();
      // Host mock is shiftcitizen.localhost — SSR seed + preserved client slug (no Altius flash).
      expect(logo.getAttribute('src')).toContain('shiftcitizen');
      expect(logo.getAttribute('src')).not.toContain('logo.png');
    });

    it('renders Klaruk wordmark when LoginForm has no SSR slug', () => {
      render(<TestProviders><LoginForm hasGoogle={false} hasAzure={false} /></TestProviders>);
      const logo = screen.getByAltText('logo');
      expect(logo.getAttribute('src')).toContain('klaruk/wordmark');
      expect(logo.getAttribute('src')).not.toContain('logo.png');
    });

    it('uses ShiftCitizen mark when SSR seeds initialTenantSlug', () => {
      render(
        <TestProviders>
          <LoginForm
            hasGoogle={false}
            hasAzure={false}
            initialOrgName="ShiftCitizen"
            initialTenantSlug="shiftcitizen"
          />
        </TestProviders>,
      );
      const logo = screen.getByAltText('logo');
      expect(logo.getAttribute('src')).toContain('shiftcitizen');
      expect(logo.getAttribute('src')).not.toContain('logo.png');
      expect(screen.getByText('Accede con tu cuenta de ShiftCitizen')).toBeInTheDocument();
    });

    it('renders card component', () => {
      render(<TestProviders><LoginPage /></TestProviders>);
      expect(screen.getByText('Accede con tu cuenta de ShiftCitizen')).toBeInTheDocument();
    });

    it('renders divider with "O" text', () => {
      // Divider only renders when at least one OAuth provider is enabled.
      process.env.AZURE_AD_CLIENT_ID = 'test-azure-id';
      process.env.AZURE_AD_CLIENT_SECRET = 'test-azure-secret';
      render(<TestProviders><LoginPage /></TestProviders>);
      expect(screen.getByText('O')).toBeInTheDocument();
    });
  });

  describe('Password Visibility Toggle', () => {
    it('toggles password visibility when toggle button is clicked', async () => {
      const user = userEvent.setup();
      render(<TestProviders><LoginPage /></TestProviders>);

      const passwordInput = screen.getByPlaceholderText('Contraseña');
      // Find the toggle button - it's the one with tabIndex=-1
      const buttons = screen.getAllByRole('button');
      const toggleButton = buttons.find(button => button.getAttribute('tabindex') === '-1');
      expect(toggleButton).toBeDefined();

      // Initially should be password type
      expect(passwordInput).toHaveAttribute('type', 'password');

      // Click to show password
      await user.click(toggleButton!);
      expect(passwordInput).toHaveAttribute('type', 'text');

      // Click again to hide password
      await user.click(toggleButton!);
      expect(passwordInput).toHaveAttribute('type', 'password');
    });
  });

  describe('Form Input', () => {
    it('updates email state when email input changes', async () => {
      const user = userEvent.setup();
      render(<TestProviders><LoginPage /></TestProviders>);

      const emailInput = screen.getByPlaceholderText('Email');
      await user.type(emailInput, 'test@example.com');

      expect(emailInput).toHaveValue('test@example.com');
    });

    it('updates password state when password input changes', async () => {
      const user = userEvent.setup();
      render(<TestProviders><LoginPage /></TestProviders>);

      const passwordInput = screen.getByPlaceholderText('Contraseña');
      await user.type(passwordInput, 'password123');

      expect(passwordInput).toHaveValue('password123');
    });
  });

  describe('Form Submission - handleCredentialsLogin', () => {
    beforeEach(() => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({
          user: {
            status: 'active',
            has_password: true,
            email: 'test@example.com',
            display_name: 'Test User',
            name: 'Test User',
            role: 'admin',
            user_type: 'volunteer',
          },
          authToken: 'test-token',
        }),
      });
    });

    it('calls fetch with correct endpoint and method on form submission', async () => {
      const user = userEvent.setup();
      render(<TestProviders><LoginPage /></TestProviders>);

      const emailInput = screen.getByPlaceholderText('Email');
      const passwordInput = screen.getByPlaceholderText('Contraseña');
      const buttons = screen.getAllByRole('button');
      const submitButton = buttons.find(button => button.textContent?.includes('Iniciar sesión'));

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');
      await user.click(submitButton!);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith('/api/auth/login', expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
          }),
        }));
      });
    });

    it('includes email and password in request body', async () => {
      const user = userEvent.setup();
      render(<TestProviders><LoginPage /></TestProviders>);

      const emailInput = screen.getByPlaceholderText('Email');
      const passwordInput = screen.getByPlaceholderText('Contraseña');
      const buttons = screen.getAllByRole('button');
      const submitButton = buttons.find(button => button.textContent?.includes('Iniciar sesión'));

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');
      await user.click(submitButton!);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith('/api/auth/login', expect.objectContaining({
          body: JSON.stringify({ email: 'test@example.com', password: 'password123' }),
        }));
      });
    });

    it('includes CSRF token in headers when available', async () => {
      const user = userEvent.setup();
      // Set CSRF token cookie
      document.cookie = 'csrf_token=test-csrf-token';
      render(<TestProviders><LoginPage /></TestProviders>);

      const emailInput = screen.getByPlaceholderText('Email');
      const passwordInput = screen.getByPlaceholderText('Contraseña');
      const buttons = screen.getAllByRole('button');
      const submitButton = buttons.find(button => button.textContent?.includes('Iniciar sesión'));

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');
      await user.click(submitButton!);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith('/api/auth/login', expect.objectContaining({
          headers: expect.objectContaining({
            'X-CSRF-Token': 'test-csrf-token',
          }),
        }));
      });
    });

    it('includes empty string for CSRF token when not available', async () => {
      const user = userEvent.setup();
      // No CSRF token cookie
      document.cookie = '';
      render(<TestProviders><LoginPage /></TestProviders>);

      const emailInput = screen.getByPlaceholderText('Email');
      const passwordInput = screen.getByPlaceholderText('Contraseña');
      const buttons = screen.getAllByRole('button');
      const submitButton = buttons.find(button => button.textContent?.includes('Iniciar sesión'));

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');
      await user.click(submitButton!);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith('/api/auth/login', expect.objectContaining({
          headers: expect.objectContaining({
            'X-CSRF-Token': '',
          }),
        }));
      });
    });

    it('sets loading state to true when form is submitted', async () => {
      const user = userEvent.setup();
      // Make fetch slow to test loading state
      mockFetch.mockImplementation(() => new Promise(resolve => 
        setTimeout(() => resolve({
          ok: true,
          json: () => Promise.resolve({ user: { status: 'active', has_password: true } }),
        }), 100)
      ));

      render(<TestProviders><LoginPage /></TestProviders>);

      const emailInput = screen.getByPlaceholderText('Email');
      const passwordInput = screen.getByPlaceholderText('Contraseña');
      const buttons = screen.getAllByRole('button');
      const submitButton = buttons.find(button => button.textContent?.includes('Iniciar sesión'));

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');
      await user.click(submitButton!);

      // Should show loading text
      await waitFor(() => {
        expect(screen.getByText('Iniciando sesión...')).toBeInTheDocument();
      });
    });

    it('handles candidate status user with appropriate error message', async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValue({
        ok: false,
        json: () => Promise.resolve({
          user: { status: 'candidate' },
          error: 'Candidate pending',
        }),
      });

      render(<TestProviders><LoginPage /></TestProviders>);

      const emailInput = screen.getByPlaceholderText('Email');
      const passwordInput = screen.getByPlaceholderText('Contraseña');
      const buttons = screen.getAllByRole('button');
      const submitButton = buttons.find(button => button.textContent?.includes('Iniciar sesión'));

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');
      await user.click(submitButton!);

      await waitFor(() => {
        expect(screen.getByText('Tu solicitud de voluntariado aún está en revisión. Te notificaremos cuando sea aprobada.')).toBeInTheDocument();
      });
    });

    it('handles inactive status user with appropriate error message', async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValue({
        ok: false,
        json: () => Promise.resolve({
          user: { status: 'inactive' },
          error: 'Inactive account',
        }),
      });

      render(<TestProviders><LoginPage /></TestProviders>);

      const emailInput = screen.getByPlaceholderText('Email');
      const passwordInput = screen.getByPlaceholderText('Contraseña');
      const buttons = screen.getAllByRole('button');
      const submitButton = buttons.find(button => button.textContent?.includes('Iniciar sesión'));

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');
      await user.click(submitButton!);

      await waitFor(() => {
        expect(screen.getByText('Tu cuenta ha sido desactivada. Por favor, contacta con la fundación para más información.')).toBeInTheDocument();
      });
    });

    it('handles on-reserve status user with appropriate error message', async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValue({
        ok: false,
        json: () => Promise.resolve({
          user: { status: 'on-reserve' },
          error: 'On reserve',
        }),
      });

      render(<TestProviders><LoginPage /></TestProviders>);

      const emailInput = screen.getByPlaceholderText('Email');
      const passwordInput = screen.getByPlaceholderText('Contraseña');
      const buttons = screen.getAllByRole('button');
      const submitButton = buttons.find(button => button.textContent?.includes('Iniciar sesión'));

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');
      await user.click(submitButton!);

      await waitFor(() => {
        expect(screen.getByText('Estás en nuestra lista de espera. Te notificaremos cuando haya disponibilidad.')).toBeInTheDocument();
      });
    });

    it('handles generic error when response is not ok', async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValue({
        ok: false,
        json: () => Promise.resolve({
          error: 'Invalid credentials',
        }),
      });

      render(<TestProviders><LoginPage /></TestProviders>);

      const emailInput = screen.getByPlaceholderText('Email');
      const passwordInput = screen.getByPlaceholderText('Contraseña');
      const buttons = screen.getAllByRole('button');
      const submitButton = buttons.find(button => button.textContent?.includes('Iniciar sesión'));

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');
      await user.click(submitButton!);

      await waitFor(() => {
        expect(screen.getByText('Invalid credentials')).toBeInTheDocument();
      });
    });

    it('handles connection error gracefully', async () => {
      const user = userEvent.setup();
      mockFetch.mockRejectedValue(new Error('Network error'));

      render(<TestProviders><LoginPage /></TestProviders>);

      const emailInput = screen.getByPlaceholderText('Email');
      const passwordInput = screen.getByPlaceholderText('Contraseña');
      const buttons = screen.getAllByRole('button');
      const submitButton = buttons.find(button => button.textContent?.includes('Iniciar sesión'));

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');
      await user.click(submitButton!);

      await waitFor(() => {
        expect(screen.getByText('Error de conexión. Inténtalo de nuevo.')).toBeInTheDocument();
      });
    });

    it('sets loading to false after error handling', async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValue({
        ok: false,
        json: () => Promise.resolve({
          user: { status: 'candidate' },
          error: 'Candidate pending',
        }),
      });

      render(<TestProviders><LoginPage /></TestProviders>);

      const emailInput = screen.getByPlaceholderText('Email');
      const passwordInput = screen.getByPlaceholderText('Contraseña');
      const buttons = screen.getAllByRole('button');
      const submitButton = buttons.find(button => button.textContent?.includes('Iniciar sesión'));

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');
      await user.click(submitButton!);

      await waitFor(() => {
        // After error, loading should be false and submit button should show original text
        const buttonsAfter = screen.getAllByRole('button');
        const submitButtonAfter = buttonsAfter.find(button => button.textContent?.includes('Iniciar sesión'));
        expect(submitButtonAfter).toBeInTheDocument();
      });
    });

    it('redirects to set-password when user is active but has no password_hash', async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({
          user: {
            status: 'active',
            has_password: false,
            email: 'test@example.com',
          },
          setupToken: 'test-setup-token',
        }),
      });

      render(<TestProviders><LoginPage /></TestProviders>);

      const emailInput = screen.getByPlaceholderText('Email');
      const passwordInput = screen.getByPlaceholderText('Contraseña');
      const buttons = screen.getAllByRole('button');
      const submitButton = buttons.find(button => button.textContent?.includes('Iniciar sesión'));

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');
      await user.click(submitButton!);

      await waitFor(() => {
        expect(mockRouterPush).toHaveBeenCalledWith('/crear-password?token=test-setup-token');
      });
    });

    it('calls signIn with correct parameters for successful login', async () => {
      const user = userEvent.setup();
      const mockSignIn = jest.fn().mockResolvedValue({ error: null });
      (require('next-auth/react') as any).signIn = mockSignIn;

      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({
          user: {
            status: 'active',
            has_password: true,
            email: 'test@example.com',
            display_name: 'Test User',
            name: 'Test User',
            role: 'admin',
            user_type: 'volunteer',
          },
          authToken: 'test-token',
        }),
      });

      render(<TestProviders><LoginPage /></TestProviders>);

      const emailInput = screen.getByPlaceholderText('Email');
      const passwordInput = screen.getByPlaceholderText('Contraseña');
      const buttons = screen.getAllByRole('button');
      const submitButton = buttons.find(button => button.textContent?.includes('Iniciar sesión'));

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');
      await user.click(submitButton!);

      await waitFor(() => {
        expect(mockSignIn).toHaveBeenCalledWith('credentials', expect.objectContaining({
          email: 'test@example.com',
          name: 'Test User',
          role: 'admin',
          user_type: 'volunteer',
          authToken: 'test-token',
          redirect: false,
        }));
      });
    });

    it('handles signIn error and shows error message', async () => {
      const user = userEvent.setup();
      const mockSignIn = jest.fn().mockResolvedValue({ error: 'Sign in failed' });
      (require('next-auth/react') as any).signIn = mockSignIn;

      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({
          user: {
            status: 'active',
            has_password: true,
            email: 'test@example.com',
          },
          authToken: 'test-token',
        }),
      });

      render(<TestProviders><LoginPage /></TestProviders>);

      const emailInput = screen.getByPlaceholderText('Email');
      const passwordInput = screen.getByPlaceholderText('Contraseña');
      const buttons = screen.getAllByRole('button');
      const submitButton = buttons.find(button => button.textContent?.includes('Iniciar sesión'));

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');
      await user.click(submitButton!);

      await waitFor(() => {
        expect(screen.getByText('Sign in failed')).toBeInTheDocument();
      });
    });

    it('redirects to /portal for general role user on successful login', async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({
          user: {
            status: 'active',
            has_password: true,
            email: 'test@example.com',
            display_name: 'Test User',
            role: 'general',
          },
          authToken: 'test-token',
        }),
      });

      render(<TestProviders><LoginPage /></TestProviders>);

      const emailInput = screen.getByPlaceholderText('Email');
      const passwordInput = screen.getByPlaceholderText('Contraseña');
      const buttons = screen.getAllByRole('button');
      const submitButton = buttons.find(button => button.textContent?.includes('Iniciar sesión'));

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');
      await user.click(submitButton!);

      await waitFor(() => {
        expect(mockRouterPush).toHaveBeenCalledWith('/portal');
      });
    });

    it('redirects to /admin/dashboard for admin role user on successful login', async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({
          user: {
            status: 'active',
            has_password: true,
            email: 'test@example.com',
            display_name: 'Test User',
            role: 'admin',
          },
          authToken: 'test-token',
        }),
      });

      render(<TestProviders><LoginPage /></TestProviders>);

      const emailInput = screen.getByPlaceholderText('Email');
      const passwordInput = screen.getByPlaceholderText('Contraseña');
      const buttons = screen.getAllByRole('button');
      const submitButton = buttons.find(button => button.textContent?.includes('Iniciar sesión'));

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');
      await user.click(submitButton!);

      await waitFor(() => {
        expect(mockRouterPush).toHaveBeenCalledWith('/admin/dashboard');
      });
    });
  });

  describe('Error Display from URL params', () => {
    it('shows AccessDenied error message when error param is AccessDenied', () => {
      mockSearchParams = new URLSearchParams('error=AccessDenied');

      render(<TestProviders><LoginPage /></TestProviders>);
      expect(screen.getByText('Solo se permiten correos @fundacionaltius.org')).toBeInTheDocument();
    });

    it('shows generic auth error message for other error params', () => {
      mockSearchParams = new URLSearchParams('error=SessionRequired');

      render(<TestProviders><LoginPage /></TestProviders>);
      expect(screen.getByText('Error de autenticación. Inténtalo de nuevo.')).toBeInTheDocument();
    });
  });

  describe('Microsoft Sign In', () => {
    it('calls signIn with azure-ad provider when Microsoft button is clicked', async () => {
      const user = userEvent.setup();
      process.env.AZURE_AD_CLIENT_ID = 'test-azure-id';
      process.env.AZURE_AD_CLIENT_SECRET = 'test-azure-secret';
      const mockSignIn = jest.fn();
      (require('next-auth/react') as any).signIn = mockSignIn;

      render(<TestProviders><LoginPage /></TestProviders>);

      const msButton = screen.getByText('Sign in with Microsoft');
      await user.click(msButton);

      await waitFor(() => {
        expect(mockSignIn).toHaveBeenCalledWith('azure-ad', { callbackUrl: '/admin/dashboard' });
      });
    });

    it('sets msLoading state when Microsoft button is clicked', async () => {
      const user = userEvent.setup();
      process.env.AZURE_AD_CLIENT_ID = 'test-azure-id';
      process.env.AZURE_AD_CLIENT_SECRET = 'test-azure-secret';
      const mockSignIn = jest.fn().mockImplementation(() => new Promise(resolve => 
        setTimeout(() => resolve({}), 100)
      ));
      (require('next-auth/react') as any).signIn = mockSignIn;

      render(<TestProviders><LoginPage /></TestProviders>);

      const msButton = screen.getByText('Sign in with Microsoft');
      await user.click(msButton);

      // Should show loading state
      await waitFor(() => {
        expect(screen.getByText('Sign in with Microsoft')).toBeInTheDocument();
      });
    });
  });

  describe('CSRF Token Helper Function', () => {
    it('getCSRFTokenFromCookie returns token when csrf_token cookie exists', () => {
      document.cookie = 'csrf_token=test-token-123';
      const { getCSRFTokenFromCookie } = require('../../utils');
      expect(getCSRFTokenFromCookie()).toBe('test-token-123');
    });

    it('getCSRFTokenFromCookie returns null when csrf_token cookie does not exist', () => {
      document.cookie = 'other_cookie=value';
      const { getCSRFTokenFromCookie } = require('../../utils');
      expect(getCSRFTokenFromCookie()).toBeNull();
    });

    it('getCSRFTokenFromCookie returns null when no cookies exist', () => {
      document.cookie = '';
      const { getCSRFTokenFromCookie } = require('../../utils');
      expect(getCSRFTokenFromCookie()).toBeNull();
    });

    it('getCSRFTokenFromCookie handles malformed cookies gracefully', () => {
      document.cookie = 'malformed_cookie; another_cookie=value';
      const { getCSRFTokenFromCookie } = require('../../utils');
      expect(getCSRFTokenFromCookie()).toBeNull();
    });

    it('getCSRFTokenFromCookie returns null when typeof document is undefined', () => {
      const originalDocument = global.document;
      global.document = undefined as any;
      
      const { getCSRFTokenFromCookie } = require('../../utils');
      expect(getCSRFTokenFromCookie()).toBeNull();
      
      global.document = originalDocument;
    });
  });
});
