import { Routes, Route } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Home } from './pages/Home';
import { Blog } from './pages/Blog';
import { Post } from './pages/Post';
import { BlogSectionPage } from './pages/BlogSectionPage';
import { Gallery } from './pages/Gallery';
import { AlbumPage } from './pages/AlbumPage';
import { Projects } from './pages/Projects';
import { Register } from './pages/Register';
import { VerifyEmail } from './pages/VerifyEmail';
import { Login } from './pages/Login';
import { NotFound } from './pages/NotFound';
import { SettingsProvider } from './contexts/SettingsContext';
import { ThemeProvider } from './theme/ThemeProvider';

function App() {
  return (
    <SettingsProvider>
      <ThemeProvider>
        <Layout>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/blog" element={<Blog />} />
            <Route path="/blog/sections/*" element={<BlogSectionPage />} />
            <Route path="/blog/:slug" element={<Post />} />
            <Route path="/gallery" element={<Gallery />} />
            <Route path="/gallery/:slug" element={<AlbumPage />} />
            <Route path="/projects" element={<Projects />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/verify-email" element={<VerifyEmail />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Layout>
      </ThemeProvider>
    </SettingsProvider>
  );
}

export default App;
