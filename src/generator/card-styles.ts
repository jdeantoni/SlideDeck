import * as fs from 'fs';
import * as path from 'path';

export const cardStyles = fs.readFileSync(path.join(__dirname, '../../assets/cards.css'), 'utf8');
