import React from 'react';
import { NavLink } from 'react-router-dom';

/** Switches the Broadcast section between its email and push pages. */
export const BroadcastChannelTabs: React.FC = () => {
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `broadcast__mode${isActive ? ' broadcast__mode--active' : ''}`;

  return (
    <nav className="broadcast__modes broadcast__channels" aria-label="Broadcast channel">
      <NavLink to="/broadcast" end className={linkClass}>
        Email
      </NavLink>
      <NavLink to="/broadcast/push" className={linkClass}>
        Push notification
      </NavLink>
    </nav>
  );
};
