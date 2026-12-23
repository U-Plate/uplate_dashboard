import { ProductPage } from './pages/ProductPage';
import { UserAccountsPage } from './pages/UserAccountsPage';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import './index.css';
import './App.css';
import { AppProvider } from './contexts/AppContext';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { SectionsPage } from './pages/SectionsPage';
import { SectionForm } from './pages/SectionForm';
import { RestaurantsPage } from './pages/RestaurantsPage';
import { RestaurantForm } from './pages/RestaurantForm';
import { RestaurantDetailPage } from './pages/RestaurantDetailPage';
import { SchoolFoodOverridesPage } from './pages/SchoolFoodOverridesPage';
import { SchoolMenusPage } from './pages/SchoolMenusPage';
import { FoodForm } from './pages/FoodForm';
import { MenuItemForm } from './pages/MenuItemForm';
import { QuickMenuItemForm } from './pages/QuickMenuItemForm';
import { FeedbackPage } from './pages/FeedbackPage';
import { QuotesPage } from './pages/QuotesPage';
import { SurveyPage } from './pages/SurveyPage';
import { AiFeedbackPage } from './pages/AiFeedbackPage';
import { FoodPhotosPage } from './pages/FoodPhotosPage';
import { InternApplicantsPage } from './pages/InternApplicantsPage';
import { ContestsPage } from './pages/ContestsPage';
import { ContestForm } from './pages/ContestForm';
import { ContestPage } from './pages/ContestPage';
import { BroadcastPage } from './pages/BroadcastPage';
import { PushBroadcastPage } from './pages/PushBroadcastPage';
import { RestaurantAccountsPage } from './pages/RestaurantAccountsPage';
import { PosterQrPage } from './pages/PosterQrPage';
import { SchoolwideCompetitionsPage } from './pages/SchoolwideCompetitionsPage';
import { SchoolwideCompetitionForm } from './pages/SchoolwideCompetitionForm';
import { SchoolwideCompetitionPage } from './pages/SchoolwideCompetitionPage';
import { GroupsPage } from './pages/GroupsPage';
import { GroupForm } from './pages/GroupForm';
import { GroupPage } from './pages/GroupPage';

function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="sections" element={<SectionsPage />} />
            <Route path="sections/new" element={<SectionForm />} />
            <Route path="sections/:id/edit" element={<SectionForm />} />
            <Route path="restaurants" element={<RestaurantsPage />} />
            <Route path="user-accounts" element={<UserAccountsPage />} />
            <Route path="school-food-overrides" element={<SchoolFoodOverridesPage />} />
            <Route path="school-menus" element={<SchoolMenusPage />} />
            <Route path="restaurant-accounts" element={<RestaurantAccountsPage />} />
            <Route path="restaurants/new" element={<RestaurantForm />} />
            <Route path="restaurants/:id/edit" element={<RestaurantForm />} />
            <Route path="restaurants/:id" element={<RestaurantDetailPage />} />
            <Route path="restaurants/:id/foods/new" element={<FoodForm />} />
            <Route path="restaurants/:id/foods/:foodId/edit" element={<FoodForm />} />
            <Route path="restaurants/:id/menu-items/new" element={<MenuItemForm />} />
            <Route path="restaurants/:id/menu-items/quick-add" element={<QuickMenuItemForm />} />
            <Route path="restaurants/:id/menu-items/:menuItemId/edit" element={<MenuItemForm />} />
            <Route path="feedback" element={<FeedbackPage />} />
            <Route path="quotes" element={<QuotesPage />} />
            <Route path="survey" element={<SurveyPage />} />
            <Route path="ai-feedback" element={<AiFeedbackPage />} />
            <Route path="food-photos" element={<FoodPhotosPage />} />
            <Route path="applicants" element={<InternApplicantsPage />} />
            <Route path="broadcast" element={<BroadcastPage />} />
            <Route path="broadcast/push" element={<PushBroadcastPage />} />
            <Route path="poster-qr" element={<PosterQrPage />} />
             <Route path="contests" element={<ContestsPage />} />
             <Route path="contests/new" element={<ContestForm />} />
             <Route path="contests/:id" element={<ContestPage />} />
             <Route path="school-competitions" element={<SchoolwideCompetitionsPage />} />
             <Route path="school-competitions/new" element={<SchoolwideCompetitionForm />} />
             <Route path="school-competitions/:id/edit" element={<SchoolwideCompetitionForm />} />
             <Route path="school-competitions/:id" element={<SchoolwideCompetitionPage />} />
             <Route path="product" element={<ProductPage />} />
             <Route path="groups" element={<GroupsPage />} />
             <Route path="groups/new" element={<GroupForm />} />
             <Route path="groups/:id/edit" element={<GroupForm />} />
             <Route path="groups/:id" element={<GroupPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

export default App;
