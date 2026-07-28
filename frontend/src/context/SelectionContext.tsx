import { createContext, useContext, useReducer, type Dispatch, type ReactNode } from 'react';

export type TabId = 'indicators' | 'comparison' | 'actors' | 'gdp';

export interface SelectionState {
  selectedStates: string[];
  selectedDistricts: string[];
  domainFilter: string | null;
  selectedIndicatorIds: string[];
  selectedPeriods: string[];
  activeTab: TabId;
  toast: string;
}

type Action =
  | { type: 'ADD_STATE'; stateLgdCode: string }
  | { type: 'REMOVE_STATE'; stateLgdCode: string }
  | { type: 'ADD_DISTRICT'; districtLgdCode: string }
  | { type: 'REMOVE_DISTRICT'; districtLgdCode: string }
  | { type: 'SET_DOMAIN_FILTER'; domain: string | null }
  | { type: 'SET_INDICATOR_IDS'; indicatorIds: string[] }
  | { type: 'TOGGLE_INDICATOR'; indicatorId: string }
  | { type: 'SET_PERIODS'; periods: string[] }
  | { type: 'TOGGLE_PERIOD'; period: string }
  | { type: 'SET_TAB'; tab: TabId }
  | { type: 'SET_TOAST'; message: string }
  | { type: 'CLEAR_SELECTION' };

const initialState: SelectionState = {
  selectedStates: [],
  selectedDistricts: [],
  domainFilter: null,
  selectedIndicatorIds: [],
  selectedPeriods: [],
  activeTab: 'indicators',
  toast: '',
};

function reducer(state: SelectionState, action: Action): SelectionState {
  switch (action.type) {
    case 'ADD_STATE':
      return state.selectedStates.includes(action.stateLgdCode)
        ? state
        : { ...state, selectedStates: [...state.selectedStates, action.stateLgdCode] };
    case 'REMOVE_STATE': {
      const remainingStates = state.selectedStates.filter((s) => s !== action.stateLgdCode);
      // Clearing a state also clears any districts selected within it — the
      // tray and the state it belongs to are coupled, per the Phase 2 plan.
      return { ...state, selectedStates: remainingStates };
    }
    case 'ADD_DISTRICT':
      return state.selectedDistricts.includes(action.districtLgdCode)
        ? state
        : { ...state, selectedDistricts: [...state.selectedDistricts, action.districtLgdCode] };
    case 'REMOVE_DISTRICT':
      return { ...state, selectedDistricts: state.selectedDistricts.filter((d) => d !== action.districtLgdCode) };
    case 'SET_DOMAIN_FILTER':
      // Sub-indicator selection is domain-scoped — clear it here so the page
      // can default-select-all for the newly picked domain without stale
      // ids from the previous one lingering.
      return { ...state, domainFilter: action.domain, selectedIndicatorIds: [], selectedPeriods: [] };
    case 'SET_INDICATOR_IDS':
      return { ...state, selectedIndicatorIds: action.indicatorIds };
    case 'TOGGLE_INDICATOR': {
      const has = state.selectedIndicatorIds.includes(action.indicatorId);
      return {
        ...state,
        selectedIndicatorIds: has
          ? state.selectedIndicatorIds.filter((id) => id !== action.indicatorId)
          : [...state.selectedIndicatorIds, action.indicatorId],
      };
    }
    case 'SET_PERIODS':
      return { ...state, selectedPeriods: action.periods };
    case 'TOGGLE_PERIOD': {
      const has = state.selectedPeriods.includes(action.period);
      return {
        ...state,
        selectedPeriods: has ? state.selectedPeriods.filter((p) => p !== action.period) : [...state.selectedPeriods, action.period],
      };
    }
    case 'SET_TAB':
      return { ...state, activeTab: action.tab };
    case 'SET_TOAST':
      return { ...state, toast: action.message };
    case 'CLEAR_SELECTION':
      return { ...state, selectedStates: [], selectedDistricts: [] };
    default:
      return state;
  }
}

const SelectionContext = createContext<SelectionState | null>(null);
const SelectionDispatchContext = createContext<Dispatch<Action> | null>(null);

export function SelectionProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  return (
    <SelectionContext.Provider value={state}>
      <SelectionDispatchContext.Provider value={dispatch}>{children}</SelectionDispatchContext.Provider>
    </SelectionContext.Provider>
  );
}

export function useSelection(): SelectionState {
  const ctx = useContext(SelectionContext);
  if (!ctx) throw new Error('useSelection must be used within a SelectionProvider');
  return ctx;
}

export function useSelectionDispatch(): Dispatch<Action> {
  const ctx = useContext(SelectionDispatchContext);
  if (!ctx) throw new Error('useSelectionDispatch must be used within a SelectionProvider');
  return ctx;
}
