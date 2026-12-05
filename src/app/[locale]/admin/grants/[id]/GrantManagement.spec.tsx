import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { TestProviders } from '../../../../test-utils';
import { GrantRequirementsCard, requirementFileError } from './GrantRequirementsCard';
import { GrantNoticesTab } from './GrantNoticesTab';
import { AccessGate, accessStatusOf } from '@/components/admin/AccessGate';
import { grantApi } from '@/lib/api/grantApi';
import { grantReminderSettingsApi } from '@/lib/api/fundOpportunityApi';
import { VALID_STATUS_TRANSITIONS } from '@/types/grant';

jest.mock('@/lib/api/grantApi', () => ({
  grantApi: { updateRequirement: jest.fn(), createRequirement: jest.fn() },
}));
jest.mock('@/lib/api/fundOpportunityApi', () => ({
  grantReminderSettingsApi: { get: jest.fn(), update: jest.fn() },
}));

const api = grantApi as jest.Mocked<typeof grantApi>;
const settings = grantReminderSettingsApi as jest.Mocked<typeof grantReminderSettingsApi>;

const requirement = { id: 'r1', grant_id: 'g1', title: 'Memoria', required: true, completed: false, created_at: '', updated_at: '' };
const data = {
  requirements: [requirement],
  completion: { total: 1, completed: 0, required_total: 1, required_completed: 0, percent: 0, ready_to_submit: false },
};

describe('requirement attachments (V-07, V-08)', () => {
  it('rejects bad formats and sizes before calling the API', () => {
    expect(requirementFileError(new File(['x'], 'a.exe'))).toBe('fileFormatError');
    const big = new File(['x'], 'a.pdf');
    Object.defineProperty(big, 'size', { value: 10 * 1024 * 1024 + 1 });
    expect(requirementFileError(big)).toBe('fileSizeError');
    expect(requirementFileError(new File(['x'], 'a.PDF'))).toBeNull();
  });

  it('uploads a valid file and shows a format error for .exe', async () => {
    api.updateRequirement.mockResolvedValue({ success: true } as never);
    const onChanged = jest.fn();
    render(
      <TestProviders>
        <GrantRequirementsCard grantId="g1" data={data} onChanged={onChanged} />
      </TestProviders>,
    );
    const input = screen.getByLabelText(/Adjuntar documento: Memoria/);
    const pdf = new File(['x'], 'cert.pdf', { type: 'application/pdf' });
    fireEvent.change(input, { target: { files: [pdf] } });
    await waitFor(() => expect(api.updateRequirement).toHaveBeenCalledWith('g1', 'r1', { file: pdf }));

    api.updateRequirement.mockClear();
    fireEvent.change(input, { target: { files: [new File(['x'], 'setup.exe')] } });
    expect(await screen.findByText(/Formato no permitido/)).toBeInTheDocument();
    expect(api.updateRequirement).not.toHaveBeenCalled();
  });

  it('shows the back error when marking without attachment (400)', async () => {
    api.updateRequirement.mockResolvedValue({ success: false, error: 'Attach a valid document' } as never);
    render(
      <TestProviders>
        <GrantRequirementsCard grantId="g1" data={data} onChanged={jest.fn()} />
      </TestProviders>,
    );
    fireEvent.click(screen.getByRole('checkbox', { name: /Memoria/ }));
    expect(await screen.findByText('Attach a valid document')).toBeInTheDocument();
  });
});

describe('GrantNoticesTab (V-12)', () => {
  it('shows tenant lead days read-only with a link to the settings page', async () => {
    settings.get.mockResolvedValue({ success: true, data: { leadDays: [30, 7] } });
    render(
      <TestProviders>
        <GrantNoticesTab />
      </TestProviders>,
    );
    expect(await screen.findByText('30')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', expect.stringContaining('/admin/fondos/alertas'));
  });
});

describe('AccessGate (V-01…V-18, Otro rol / Sin sesión)', () => {
  it('maps API failures to 403/401 only', () => {
    expect(accessStatusOf({ success: false, status: 403 })).toBe(403);
    expect(accessStatusOf({ success: false, status: 401 })).toBe(401);
    expect(accessStatusOf({ success: false, status: 400 })).toBeNull();
    expect(accessStatusOf({ success: true, status: 403 })).toBeNull();
  });

  it.each([403, 401] as const)('renders the %s screen', (status) => {
    render(
      <TestProviders>
        <AccessGate status={status} />
      </TestProviders>,
    );
    expect(screen.getByTestId(`access-${status}`)).toHaveTextContent(String(status));
  });
});

describe('status transitions', () => {
  it('allows rejected -> closed', () => {
    expect(VALID_STATUS_TRANSITIONS.rejected).toEqual(['closed']);
  });
});
