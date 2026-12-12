import { createContext, useContext, useState } from 'react';
import { currentMonth } from '../utils.js';

const MonthContext = createContext(null);
export const useMonth = () => useContext(MonthContext);

/** The month selected in the top bar; shared by dashboard, budget, analytics and insights. */
export function MonthProvider({ children }) {
  const [month, setMonth] = useState(currentMonth());
  return <MonthContext.Provider value={{ month, setMonth }}>{children}</MonthContext.Provider>;
}
