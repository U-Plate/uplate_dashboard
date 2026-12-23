import React from 'react';
import { Menu, X } from 'lucide-react';
import logo from '../assets/logo.png';
import { Link, NavLink } from 'react-router-dom';
import { useFeedback } from '../contexts/FeedbackContext';
import { useSurvey } from '../contexts/SurveyContext';
import { useFoodPhotos } from '../contexts/FoodPhotosContext';
import { useInternApplications } from '../contexts/InternApplicationsContext';
import { FoodPhotoStatus } from '../constants';
import { API_ENVIRONMENT, API_ENVIRONMENTS, switchApiEnvironment } from '../config';
import './Navigation.css';

export const Navigation: React.FC = () => {
  const [open, setOpen] = React.useState(false);
  const toggle = React.useRef<HTMLButtonElement>(null);
  const { feedback } = useFeedback();
  const unhandledCount = feedback.filter((f) => !f.handled).length;
  const { surveys } = useSurvey();
  const unreviewedSurveyCount = surveys.filter((s) => !s.reviewed).length;
  const { applications } = useInternApplications();
  const unreviewedCount = applications.filter((a) => !a.reviewed).length;
  const { photos } = useFoodPhotos();
  const pendingPhotoCount = photos.filter(
    (p) => p.status === FoodPhotoStatus.Pending,
  ).length;

  return (
    <nav className="navigation" aria-label="Main" onKeyDown={(event) => {
      if (open && event.key === 'Escape') {
        setOpen(false);
        toggle.current?.focus();
      }
    }} onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <div className="navigation__container">
        <div className="navigation__brand">
          <Link className="navigation__logo" to="/" onClick={() => setOpen(false)}>
            <img src={logo} width="30" height="30" alt="" />UPlate
          </Link>
          <label className="navigation__environment">
            <span>Database</span>
            <select
              aria-label="Database"
              data-env={API_ENVIRONMENT}
              value={API_ENVIRONMENT}
              title={API_ENVIRONMENTS[API_ENVIRONMENT]}
              onChange={(event) => {
                const environment = event.target.value;
                if (environment === 'production' || environment === 'beta') {
                  switchApiEnvironment(environment);
                }
              }}
            >
              <option value="production">Production</option>
              <option value="beta">Beta</option>
            </select>
          </label>
          <button type="button" ref={toggle} className="navigation__toggle"
            aria-expanded={open} aria-controls="main-links" onClick={() => setOpen(!open)}>
            {open ? <X size={18} /> : <Menu size={18} />} Menu
          </button>
        </div>
        <ul id="main-links" className={`navigation__list${open ? ' navigation__list--open' : ''}`}
          onClick={(event) => {
            if ((event.target as Element).closest('a')) setOpen(false);
          }}>
          <li className="navigation__item">
            <NavLink
              to="/"
              className={({ isActive }) =>
                `navigation__link${isActive ? ' navigation__link--active' : ''}`
              }
              end
            >
              Dashboard
            </NavLink>
          </li>
          <li className="navigation__item"><NavLink to="/user-accounts" className={({ isActive }) => `navigation__link${isActive ? ' navigation__link--active' : ''}`}>User accounts</NavLink></li>
          <li className="navigation__item">
            <NavLink
              to="/sections"
              className={({ isActive }) =>
                `navigation__link${isActive ? ' navigation__link--active' : ''}`
              }
            >
              Sections
            </NavLink>
          </li>
          <li className="navigation__item">
            <NavLink
              to="/restaurants"
              className={({ isActive }) =>
                `navigation__link${isActive ? ' navigation__link--active' : ''}`
              }
            >
              Restaurants
            </NavLink>
          </li>
          <li className="navigation__item">
            <NavLink to="/school-food-overrides" className={({ isActive }) =>
              `navigation__link${isActive ? ' navigation__link--active' : ''}`}>
              Food Overrides
            </NavLink>
          </li>
          <li className="navigation__item">
            <NavLink to="/school-menus" className={({ isActive }) =>
              `navigation__link${isActive ? ' navigation__link--active' : ''}`}>
              School Menus
            </NavLink>
          </li>
          <li className="navigation__item">
            <NavLink
              to="/restaurant-accounts"
              className={({ isActive }) =>
                `navigation__link${isActive ? ' navigation__link--active' : ''}`
              }
            >
              Restaurant accounts
            </NavLink>
          </li>
          <li className="navigation__item">
            <NavLink
              to="/contests"
              className={({ isActive }) =>
                `navigation__link${isActive ? ' navigation__link--active' : ''}`
              }
            >
              Contests
            </NavLink>
          </li>
          <li className="navigation__item">
            <NavLink
              to="/school-competitions"
              className={({ isActive }) =>
                `navigation__link${isActive ? ' navigation__link--active' : ''}`
              }
            >
              Campus competitions
            </NavLink>
          </li>
          <li className="navigation__item">
            <NavLink
              to="/product"
              className={({ isActive }) =>
                `navigation__link${isActive ? ' navigation__link--active' : ''}`
              }
            >
              Product analytics
            </NavLink>
          </li>
          <li className="navigation__item">
            <NavLink
              to="/groups"
              className={({ isActive }) =>
                `navigation__link${isActive ? ' navigation__link--active' : ''}`
              }
            >
              Groups
            </NavLink>
          </li>
          <li className="navigation__item">
            <NavLink
              to="/feedback"
              className={({ isActive }) =>
                `navigation__link${isActive ? ' navigation__link--active' : ''}`
              }
            >
              <span>Feedback</span>
              {unhandledCount > 0 && (
                <span
                  className="navigation__badge"
                  aria-label={`${unhandledCount} unhandled`}
                >
                  {unhandledCount > 99 ? '99+' : unhandledCount}
                </span>
              )}
            </NavLink>
          </li>
          <li className="navigation__item">
            <NavLink
              to="/quotes"
              className={({ isActive }) =>
                `navigation__link${isActive ? ' navigation__link--active' : ''}`
              }
            >
              Quotes
            </NavLink>
          </li>
          <li className="navigation__item">
            <NavLink
              to="/survey"
              className={({ isActive }) =>
                `navigation__link${isActive ? ' navigation__link--active' : ''}`
              }
            >
              <span>Survey</span>
              {unreviewedSurveyCount > 0 && (
                <span
                  className="navigation__badge"
                  aria-label={`${unreviewedSurveyCount} unreviewed`}
                >
                  {unreviewedSurveyCount > 99 ? '99+' : unreviewedSurveyCount}
                </span>
              )}
            </NavLink>
          </li>
          <li className="navigation__item">
            <NavLink
              to="/ai-feedback"
              className={({ isActive }) =>
                `navigation__link${isActive ? ' navigation__link--active' : ''}`
              }
            >
              AI feedback
            </NavLink>
          </li>
          <li className="navigation__item">
            <NavLink
              to="/food-photos"
              className={({ isActive }) =>
                `navigation__link${isActive ? ' navigation__link--active' : ''}`
              }
            >
              <span>Photos</span>
              {pendingPhotoCount > 0 && (
                <span
                  className="navigation__badge"
                  aria-label={`${pendingPhotoCount} awaiting review`}
                >
                  {pendingPhotoCount > 99 ? '99+' : pendingPhotoCount}
                </span>
              )}
            </NavLink>
          </li>
          <li className="navigation__item">
            <NavLink
              to="/applicants"
              className={({ isActive }) =>
                `navigation__link${isActive ? ' navigation__link--active' : ''}`
              }
            >
              <span>Applicants</span>
              {unreviewedCount > 0 && (
                <span
                  className="navigation__badge"
                  aria-label={`${unreviewedCount} unreviewed`}
                >
                  {unreviewedCount > 99 ? '99+' : unreviewedCount}
                </span>
              )}
            </NavLink>
          </li>
          <li className="navigation__item">
            <NavLink
              to="/poster-qr"
              className={({ isActive }) =>
                `navigation__link${isActive ? ' navigation__link--active' : ''}`
              }
            >
              Posters
            </NavLink>
          </li>
          <li className="navigation__item">
            <NavLink
              to="/broadcast"
              className={({ isActive }) =>
                `navigation__link${isActive ? ' navigation__link--active' : ''}`
              }
            >
              Broadcast
            </NavLink>
          </li>
        </ul>
      </div>
    </nav>
  );
};
