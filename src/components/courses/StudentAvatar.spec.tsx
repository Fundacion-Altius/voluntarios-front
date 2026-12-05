import { fireEvent, render, screen } from '@testing-library/react';
import { StudentAvatar } from './StudentAvatar';

describe('StudentAvatar', () => {
  it('shows initials when no photo src is provided', () => {
    render(<StudentAvatar name="Lucía R." email="lucia@shiftcitizen.org" />);
    const avatar = screen.getByTestId('student-avatar');
    expect(avatar).toHaveTextContent('LR');
    expect(screen.getByTestId('student-avatar-initials')).toBeInTheDocument();
    expect(screen.queryByTestId('student-avatar-img')).not.toBeInTheDocument();
  });

  it('renders the face photo when src is present', () => {
    render(
      <StudentAvatar
        name="Lucía R."
        email="lucia@shiftcitizen.org"
        src="/avatars/al-alza/lucia.jpg"
      />,
    );
    const img = screen.getByTestId('student-avatar-img');
    expect(img).toHaveAttribute('src', '/avatars/al-alza/lucia.jpg');
    expect(screen.queryByTestId('student-avatar-initials')).not.toBeInTheDocument();
  });

  it('falls back to initials when the photo fails to load', () => {
    render(
      <StudentAvatar
        name="Marco V."
        email="marco@shiftcitizen.org"
        src="/avatars/al-alza/missing.jpg"
      />,
    );
    fireEvent.error(screen.getByTestId('student-avatar-img'));
    expect(screen.getByTestId('student-avatar-initials')).toHaveTextContent('MV');
  });
});
