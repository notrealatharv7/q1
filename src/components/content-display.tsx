
'use client';

import { Download, FileText, Pencil } from 'lucide-react';
import type { SharedContent } from '@/lib/database';
import { Button } from './ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Textarea } from './ui/textarea';

interface ContentDisplayProps {
  content: SharedContent;
  isEditable?: boolean;
  onContentChange?: (newContent: string) => void;
}

export function ContentDisplay({ content, isEditable = false, onContentChange }: ContentDisplayProps) {

  const handleDownload = () => {
    if (content.type !== 'file' || !content.content) return;
    const byteCharacters = atob(content.content);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const blob = new Blob([byteArray], { type: content.mimetype });

    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = content.filename || 'download';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);
  };

  return (
    <Card className="bg-secondary">
      <CardHeader>
        <div className="flex items-center justify-between">
            <div>
                <CardTitle>Shared Content</CardTitle>
                {content.type === 'file' && <CardDescription>Your shared file is ready for download.</CardDescription>}
                 <CardDescription>Shared by: {content.senderName || 'Unknown'}</CardDescription>
            </div>
            {isEditable && content.type === 'text' && (
                <div className="flex items-center gap-2 text-muted-foreground text-sm">
                    <Pencil className="h-4 w-4" />
                    <span>You can edit this content.</span>
                </div>
            )}
        </div>
      </CardHeader>
      <CardContent>
        {content.type === 'text' ? (
            isEditable ? (
                <Textarea 
                    className="h-64 resize-none font-code bg-background"
                    value={content.content}
                    onChange={(e) => onContentChange?.(e.target.value)}
                    placeholder="The teacher can start typing here..."
                />
            ) : (
                <pre className="p-4 rounded-md bg-background overflow-x-auto min-h-[18rem] flex items-center justify-center text-muted-foreground">
                    {content.content ? (
                        <code className="font-code text-sm">
                            {content.content}
                        </code>
                    ) : (
                        <span>Waiting for the teacher to share content...</span>
                    )}
                </pre>
            )
        ) : (
          <div className="flex items-center justify-between rounded-lg border bg-background p-4">
            <div className="flex items-center gap-3">
              <FileText className="h-8 w-8 text-primary" />
              <div>
                <p className="font-medium">{content.filename}</p>
                <p className="text-sm text-muted-foreground">{content.mimetype}</p>
              </div>
            </div>
            <Button onClick={handleDownload} size="icon" variant="outline">
              <Download className="h-5 w-5" />
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
