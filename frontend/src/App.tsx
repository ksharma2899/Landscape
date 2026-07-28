import { SelectionProvider, useSelection } from './context/SelectionContext';
import { SourcesProvider } from './components/citations/SourcesContext';
import { Header } from './components/layout/Header';
import { SelectionTray } from './components/selection/SelectionTray';
import { ThematicIndicatorsPage } from './pages/ThematicIndicatorsPage';
import { StateDossierPage } from './pages/StateDossierPage';
import { ActorsPage } from './pages/ActorsPage';
import { GdpAnalysisPage } from './pages/GdpAnalysisPage';

function MainContent() {
  const { activeTab } = useSelection();

  switch (activeTab) {
    case 'comparison':
      return <StateDossierPage />;
    case 'actors':
      return <ActorsPage />;
    case 'gdp':
      return <GdpAnalysisPage />;
    case 'indicators':
    default:
      return <ThematicIndicatorsPage />;
  }
}

export default function App() {
  return (
    <SelectionProvider>
      <SourcesProvider>
        <div className="min-h-screen bg-[#F2F5F7]">
          <Header />
          <SelectionTray />
          <MainContent />
        </div>
      </SourcesProvider>
    </SelectionProvider>
  );
}
