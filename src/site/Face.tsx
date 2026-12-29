import { name } from '../results/data'
import { Chip } from '../results/parts'

/** A person with their name underneath. */
export const Face = ({ id, size = 56, dim, onClick }: { id: string; size?: number; dim?: boolean; onClick?: () => void }) => <span className="s-face"><Chip id={id} size={size} dim={dim} onClick={onClick} /><small>{name(id)}</small></span>
