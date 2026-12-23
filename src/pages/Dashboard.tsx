import React, { useState } from 'react';
import { LayoutGrid, Utensils, PencilLine, KeyRound, Gift, Trophy, MessageSquare, Quote, Send, Images, QrCode, Users } from 'lucide-react';
import logo from '../assets/logo.png';
import { useLocation, useNavigate } from 'react-router-dom';
import DashboardTile from '../components/DashboardTile';
import { useSections } from '../contexts/SectionsContext';
import { useRestaurants } from '../contexts/RestaurantsContext';
import { useFeedback } from '../contexts/FeedbackContext';
import { useContests } from '../contexts/ContestsContext';
import { useFoodPhotos } from '../contexts/FoodPhotosContext';
import { useInternApplications } from '../contexts/InternApplicationsContext';
import { FoodPhotoStatus } from '../constants';
import { hasAdminKey, setAdminKey, clearAdminKey } from '../utils/adminKey';
import './Dashboard.css';

export const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const { state } = useLocation();
  const fromProduct = state?.fromProduct === true;
  const productPath = state?.historical ? '/product?view=history' : '/product';
  const [keySet, setKeySet] = useState(() => hasAdminKey());
  const [input, setInput] = useState('');
  const [showChange, setShowChange] = useState(fromProduct && keySet);
  const { sections } = useSections();
  const { restaurants } = useRestaurants();
  const { feedback } = useFeedback();
  const { contests } = useContests();
  const { photos } = useFoodPhotos();
  const { applications } = useInternApplications();
  const unhandledCount = feedback.filter((f) => !f.handled).length;
  const pendingPhotoCount = photos.filter(
    (p) => p.status === FoodPhotoStatus.Pending
  ).length;
  const unreviewedCount = applications.filter((a) => !a.reviewed).length;
  const [now, setNow] = useState(Date.now);
  React.useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const activeContests = contests.filter(
    (c) =>
      new Date(c.startDate).getTime() <= now &&
      new Date(c.endDate).getTime() >= now
  ).length;

  const handleKeySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    setAdminKey(input.trim());
    setKeySet(true);
    setShowChange(false);
    setInput('');
    if (fromProduct) navigate(productPath, { replace: true });
  };

  const handleClearKey = () => {
    clearAdminKey();
    setKeySet(false);
    setShowChange(false);
  };

  if (!keySet || showChange) {
    return (
      <div className="dashboard-page dashboard-page--locked">
        <div className="dashboard-lock-card">
          <img className="dashboard-lock-card__badge" src={logo} alt="" />
          <h1 className="dashboard-lock-card__title">{showChange ? 'Change admin key' : 'Welcome to UPlate'}</h1>
          <p className="dashboard-lock-card__subtitle">
            {fromProduct ? 'Enter your admin key to open product analytics.' : 'Enter your admin key to access the dashboard.'}
          </p>
          <form className="dashboard-key-form" onSubmit={handleKeySubmit}>
            <label className="dashboard-key-label" htmlFor="admin-key">
              Admin key
            </label>
            <input
              id="admin-key"
              type="password"
              className="dashboard-key-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Enter admin key"
              autoFocus
            />
            <div className="dashboard-key-row">
              <button type="submit" className="dashboard-key-btn">
                {showChange ? 'Update key' : 'Unlock dashboard'}
              </button>
              {showChange && (
                <button
                  type="button"
                  className="dashboard-key-btn dashboard-key-btn--secondary"
                  onClick={() => fromProduct ? navigate(productPath, { replace: true }) : setShowChange(false)}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-page">
      <header className="dashboard-hero">
        <div className="dashboard-hero__copy">
          <h1 className="dashboard-hero__title">Dashboard</h1>
          <p className="dashboard-hero__subtitle">
            Manage campus dining, competitions, and feedback.
          </p>
        </div>
        <div className="dashboard-hero__stats">
          <div className="dashboard-stat">
            <span className="dashboard-stat__value">{sections.length}</span>
            <span className="dashboard-stat__label">Sections</span>
          </div>
          <div className="dashboard-stat">
            <span className="dashboard-stat__value">{restaurants.length}</span>
            <span className="dashboard-stat__label">Restaurants</span>
          </div>
          <div
            className={`dashboard-stat${unhandledCount > 0 ? ' dashboard-stat--alert' : ''}`}
          >
            <span className="dashboard-stat__value">{unhandledCount}</span>
            <span className="dashboard-stat__label">Unhandled feedback</span>
          </div>
        </div>
      </header>

      <section className="dashboard-tiles" aria-label="Manage">
        <DashboardTile
          name="Sections"
          description="Group restaurants by campus areas, dining halls, or zones."
          onClick={() => navigate('/sections')}
          icon={<LayoutGrid size={22} strokeWidth={1.8} />}
          meta={`${sections.length} total`}
        />
        <DashboardTile
          name="Restaurants"
          description="Browse, edit, and add restaurants along with their menus."
          onClick={() => navigate('/restaurants')}
          icon={<Utensils size={22} strokeWidth={1.8} />}
          meta={`${restaurants.length} total`}
        />
        <DashboardTile
          name="School Food Overrides"
          description="Correct shared school catalog foods and protect edits from future scrapes."
          onClick={() => navigate('/school-food-overrides')}
          icon={<PencilLine size={22} strokeWidth={1.8} />}
          meta="Nutrition & food details"
        />
        <DashboardTile
          name="Restaurant Accounts"
          description="Manage partner login accounts and their access codes."
          onClick={() => navigate('/restaurant-accounts')}
          icon={<KeyRound size={22} strokeWidth={1.8} />}
          meta="Logins & access codes"
        />
        <DashboardTile
          name="Contests"
          description="Create giveaways and track participant entries."
          onClick={() => navigate('/contests')}
          icon={<Gift size={22} strokeWidth={1.8} />}
          meta={
            activeContests > 0
              ? `${activeContests} active · ${contests.length} total`
              : `${contests.length} total`
          }
        />
        <DashboardTile
          name="Campus Macro Competitions"
          description="Run open schoolwide competitions, review nightly standings, and contact entrants."
          onClick={() => navigate('/school-competitions')}
          icon={<Trophy size={22} strokeWidth={1.8} />}
          meta="Open enrollment and prizes"
        />
        <DashboardTile
          name="Feedback"
          description="Triage incoming feedback from students and partners."
          onClick={() => navigate('/feedback')}
          icon={<MessageSquare size={22} strokeWidth={1.8} />}
          meta={
            unhandledCount === 0
              ? `${feedback.length} total · all handled`
              : `${unhandledCount} unhandled · ${feedback.length} total`
          }
        />
        <DashboardTile
          name="Quotes"
          description="Read student testimonials, ratings, and time using UPlate."
          onClick={() => navigate('/quotes')}
          icon={<Quote size={22} strokeWidth={1.8} />}
          meta="quotes.u-plate.com"
        />
        <DashboardTile
          name="Broadcast"
          description="Compose and send an email to every UPlate user."
          onClick={() => navigate('/broadcast')}
          icon={<Send size={22} strokeWidth={1.8} />}
          meta="Email all users"
        />
        <DashboardTile
          name="Food Photos"
          description="Review photos students submitted for menu items."
          onClick={() => navigate('/food-photos')}
          icon={<Images size={22} strokeWidth={1.8} />}
          meta={
            pendingPhotoCount === 0
              ? `${photos.length} total · all reviewed`
              : `${pendingPhotoCount} pending · ${photos.length} total`
          }
        />
        <DashboardTile
          name="Poster QR Builder"
          description="Replace a poster QR code and download the finished artwork."
          onClick={() => navigate('/poster-qr')}
          icon={<QrCode size={22} strokeWidth={1.8} />}
          meta="Runs locally in your browser"
        />
        <DashboardTile
          name="Applicants"
          description="Read and triage incoming intern applications."
          onClick={() => navigate('/applicants')}
          icon={<Users size={22} strokeWidth={1.8} />}
          meta={
            unreviewedCount === 0
              ? `${applications.length} total · all reviewed`
              : `${unreviewedCount} unreviewed · ${applications.length} total`
          }
        />
      </section>

      <footer className="dashboard-footer">
        <div className="dashboard-key-actions">
          <button className="dashboard-key-link" onClick={() => setShowChange(true)}>
            Change admin key
          </button>
          <span className="dashboard-key-sep">·</span>
          <button className="dashboard-key-link" onClick={handleClearKey}>
            Sign out
          </button>
        </div>
      </footer>
    </div>
  );
};
