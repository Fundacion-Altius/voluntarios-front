import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { TestProviders } from '../../../test-utils';
import { ApplyDialog } from './ApplyDialog';
import { fundOpportunityApi, type FundOpportunity } from '@/lib/api/fundOpportunityApi';

const push = jest.fn();
jest.mock('@/i18n/navigation', () => ({ useRouter: () => ({ push }), Link: ({ children }: { children: React.ReactNode }) => children }));
jest.mock('@/lib/api/fundOpportunityApi', () => ({ fundOpportunityApi: { apply: jest.fn() } }));

const api = fundOpportunityApi as jest.Mocked<typeof fundOpportunityApi>;
const opp = { id: 'o1', name: 'Acción comunitaria' } as FundOpportunity;

describe('ApplyDialog (V-03)', () => {
  it('creates the grant and opens it', async () => {
    api.apply.mockResolvedValue({ success: true, data: { id: 'g9' } });
    render(
      <TestProviders>
        <ApplyDialog opportunity={opp} onClose={jest.fn()} />
      </TestProviders>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Crear subvención' }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/admin/grants/g9'));
    expect(api.apply).toHaveBeenCalledWith('o1');
  });

  it('shows the error and stays when the back refuses', async () => {
    api.apply.mockResolvedValue({ success: false, error: 'nope', status: 403 });
    render(
      <TestProviders>
        <ApplyDialog opportunity={opp} onClose={jest.fn()} />
      </TestProviders>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Crear subvención' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('nope');
  });
});
