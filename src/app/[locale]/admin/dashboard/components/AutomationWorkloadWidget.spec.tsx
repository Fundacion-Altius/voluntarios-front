import { render, screen } from '@testing-library/react';
import { TestProviders } from '../../../../test-utils';
import { AutomationWorkloadWidget } from './AutomationWorkloadWidget';

describe('AutomationWorkloadWidget', () => {
  it('shows automated tasks, time saved and manual pending count', () => {
    render(
      <TestProviders>
        <AutomationWorkloadWidget
          metrics={{
            tasksAutomated: 65,
            hoursSaved: 5.4,
            breakdown: { member_comms: 50, churn_alerts: 10, grant_reminders: 5 },
          }}
          manualCount={5}
        />
      </TestProviders>,
    );

    expect(screen.getByTestId('automation-workload-widget')).toHaveTextContent('65');
    expect(screen.getByTestId('automation-workload-widget')).toHaveTextContent('~5,4 horas');
    expect(screen.getByTestId('automation-workload-widget')).toHaveTextContent('50');
    expect(screen.getByText(/5 tareas manuales pendientes/i)).toBeInTheDocument();
  });

  it('uses the singular for one manual task', () => {
    render(
      <TestProviders>
        <AutomationWorkloadWidget
          metrics={{ tasksAutomated: 1, hoursSaved: 0.5, breakdown: { member_comms: 1, churn_alerts: 0, grant_reminders: 0 } }}
          manualCount={1}
        />
      </TestProviders>,
    );
    expect(screen.getByText(/1 tarea manual pendiente/i)).toBeInTheDocument();
  });

  it('defaults breakdown to zeros when API omits it', () => {
    render(
      <TestProviders>
        <AutomationWorkloadWidget
          metrics={{ tasksAutomated: 3, hoursSaved: 1.2, breakdown: undefined }}
          manualCount={0}
        />
      </TestProviders>,
    );
    const widget = screen.getByTestId('automation-workload-widget');
    expect(widget).toHaveTextContent('3');
    expect(widget).toBeInTheDocument();
  });

  it('defaults partial breakdown fields without throwing', () => {
    render(
      <TestProviders>
        <AutomationWorkloadWidget
          metrics={{ tasksAutomated: 2, hoursSaved: 1, breakdown: { member_comms: 2 } }}
          manualCount={0}
        />
      </TestProviders>,
    );
    expect(screen.getByTestId('automation-workload-widget')).toHaveTextContent('2');
  });
});
