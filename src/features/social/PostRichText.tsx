import { Fragment } from 'react';

type Props = {
  text: string;
  onHashtag?: (tag: string) => void;
  onMention?: (username: string) => void;
  className?: string;
};

const TOKEN = /(https?:\/\/[^\s<>"']+|#[\p{L}\p{N}_]{2,30}|@[a-zA-Z0-9._]{3,30})/gu;

export default function PostRichText({ text, onHashtag, onMention, className }: Props) {
  return (
    <span className={className}>
      {text.split(TOKEN).map((part, index) => {
        if (/^https?:\/\//i.test(part)) {
          const cleanUrl = part.replace(/[),.!?]+$/, '');
          const suffix = part.slice(cleanUrl.length);
          return <Fragment key={index}><a className="pulse-rich-link" href={cleanUrl} target="_blank" rel="noopener noreferrer">{cleanUrl}</a>{suffix}</Fragment>;
        }
        if (part.startsWith('#')) {
          return onHashtag
            ? <button key={index} type="button" className="pulse-rich-tag" onClick={() => onHashtag(part)}>{part}</button>
            : <span key={index} className="pulse-rich-tag">{part}</span>;
        }
        if (part.startsWith('@')) {
          return onMention
            ? <button key={index} type="button" className="pulse-rich-mention" onClick={() => onMention(part.slice(1))}>{part}</button>
            : <span key={index} className="pulse-rich-mention">{part}</span>;
        }
        return <Fragment key={index}>{part}</Fragment>;
      })}
    </span>
  );
}
