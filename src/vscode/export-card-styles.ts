import * as fs from 'fs/promises';
import * as path from 'path';
import * as vscode from 'vscode';
import { cardStyles } from '../generator/card-styles';

export async function exportCardStyles(): Promise<void> {
    try {
        const document = vscode.window.activeTextEditor?.document;
        const defaultUri = document?.uri.scheme === 'file'
            ? vscode.Uri.file(path.join(path.dirname(document.uri.fsPath), 'cards.css'))
            : undefined;
        const destination = await vscode.window.showSaveDialog({
            defaultUri, filters: { CSS: ['css'] }, saveLabel: 'Export Card Styles'
        });
        if (!destination) return;
        if (destination.scheme !== 'file' || path.extname(destination.fsPath).toLowerCase() !== '.css') {
            throw new Error('Choose a local .css file.');
        }
        await fs.writeFile(destination.fsPath, cardStyles, 'utf8');
        void vscode.window.showInformationMessage(`Exported card styles: ${destination.fsPath}`);
    } catch (error) {
        void vscode.window.showErrorMessage(`Could not export card styles: ${error instanceof Error ? error.message : String(error)}`);
    }
}
