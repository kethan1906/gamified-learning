/** Entry for the server-free build: only the game, with progress kept on the device. */
import { createRoot } from 'react-dom/client'
import Jeeverse from './Jeeverse'

createRoot(document.getElementById('root')!).render(<Jeeverse user={null} />)
