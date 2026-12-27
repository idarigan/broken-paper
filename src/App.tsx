import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router";
import {
  I18nProvider,
  PageLoader,
  ThemeProvider,
  ToastProvider,
  translations,
} from "dara-ui";
import { StoreProvider } from "./lib/store";
import Layout from "./components/Layout";
import Home from "./pages/Home";
import Article from "./pages/Article";
import Archive from "./pages/Archive";
import { Authors, AuthorPage } from "./pages/Authors";
import FrontPage from "./pages/FrontPage";
import Auth from "./pages/Auth";
import Account from "./pages/Account";
import { Contact, NotFound, StaticPage } from "./pages/Simple";

const Panel = lazy(() => import("./panel/Panel"));

const themes = [
  { value: "paper", label: "Paper" },
  { value: "ink", label: "Ink" },
];

const App = () => (
  <ThemeProvider defaultTheme="paper" builtIn={[]} themes={themes}>
    <I18nProvider translations={translations} defaultLanguage="en">
      <ToastProvider>
        <BrowserRouter>
          <StoreProvider>
            <Suspense fallback={<PageLoader isLoading />}>
              <Routes>
                <Route element={<Layout />}>
                  <Route index element={<Home />} />
                  <Route path="article/:slug" element={<Article />} />
                  <Route path="latest" element={<Archive kind="latest" />} />
                  <Route path="trending" element={<Archive kind="trending" />} />
                  <Route path="search" element={<Archive kind="search" />} />
                  <Route path="category/:slug" element={<Archive kind="category" />} />
                  <Route path="tag/:slug" element={<Archive kind="tag" />} />
                  <Route path="authors" element={<Authors />} />
                  <Route path="author/:username" element={<AuthorPage />} />
                  <Route path="front-page" element={<FrontPage />} />
                  <Route path="login" element={<Auth mode="login" />} />
                  <Route path="register" element={<Auth mode="register" />} />
                  <Route path="account" element={<Account />} />
                  <Route path="page/:slug" element={<StaticPage />} />
                  <Route path="contact" element={<Contact />} />
                  <Route path="studio/*" element={<Panel area="studio" />} />
                  <Route path="admin/*" element={<Panel area="admin" />} />
                  <Route path="*" element={<NotFound />} />
                </Route>
              </Routes>
            </Suspense>
          </StoreProvider>
        </BrowserRouter>
      </ToastProvider>
    </I18nProvider>
  </ThemeProvider>
);

export default App;
