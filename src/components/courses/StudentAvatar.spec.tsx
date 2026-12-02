import { render, screen } from '@testing-library/react';
import { StudentAvatar } from './StudentAvatar';

describe('StudentAvatar', () => {
  it('renders initials to the left identity of the student', () => {
    render(<StudentAvatar name="Lucía R." email="lucia@shiftcitizen.org" />);
    const avatar = screen.getByTestId('student-avatar');
    expect(avatar).toHaveTextContent('LR');
  });
});
