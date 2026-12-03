import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, Play, Pause, UserPlus, Check, Heart } from 'lucide-react';
import type { PulsePost, PublicProfile } from '../../lib/pulse-data';
import PostActions from './PostActions';

type Props = {
  posts: PulsePost[];
  currentUid: string;
  currentName: string;
  currentUsername: string;
  followingUids: string[];
  people: PublicProfile[];
  ownProfile: PublicProfile | null;
  onFollow: (uid: string) => void;
  onOpenProfile: (profile: PublicProfile) => void;
};

function ShortVideoCard({
  post, currentUid, currentName, currentUsername, following,
  author, onFollow, onOpenProfile,
}: {
  post: PulsePost;
  currentUid: string;
  currentName: string;
  currentUsername: string;
  following: boolean;
  author?: PublicProfile;
  onFollow: (uid: string) => void;
  onOpenProfile: (profile: PublicProfile) => void;
}) {
  const cardRef = useRef<HTMLElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [heartBurst, setHeartBurst] = useState(false);
  const lastTapRef = useRef(0);

  useEffect(() => {
    const card = cardRef.current;
    const video = videoRef.current;
    if (!card || !video) return;

    let isVisible = false;
    const syncPlayback = () => {
      const dataSaverEnabled = document.documentElement.dataset.pulseDataSaver === 'true';
      const shouldAutoplay = document.documentElement.dataset.pulseAutoplay !== 'false'
        && !dataSaverEnabled;
      // Keep the media element itself in sync when the account preference changes,
      // not just the next React render of the feed.
      video.preload = dataSaverEnabled ? 'none' : 'metadata';
      if (isVisible && shouldAutoplay) {
        void video.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
      } else {
        video.pause();
        setPlaying(false);
      }
    };
    const observer = new IntersectionObserver(entries => {
      isVisible = Boolean(entries[0]?.isIntersecting && entries[0].intersectionRatio >= 0.68);
      syncPlayback();
    }, { threshold: [0, 0.35, 0.68, 1] });
    const preferenceObserver = new MutationObserver(syncPlayback);
    preferenceObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-pulse-autoplay', 'data-pulse-data-saver'] });
    observer.observe(card);
    return () => {
      observer.disconnect();
      preferenceObserver.disconnect();
      video.pause();
    };
  }, [post.id, post.mediaURL]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = muted;
  }, [muted]);

  const openAuthor = () => {
    if (author) onOpenProfile(author);
  };

  return (
    <article className="pulse-short-video-card" ref={cardRef}>
      <video
        ref={videoRef}
        className="pulse-short-video"
        src={post.mediaURL}
        poster={post.authorPhotoURL || undefined}
        playsInline
        muted={muted}
        loop
        preload={document.documentElement.dataset.pulseDataSaver === 'true' ? 'none' : 'metadata'}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onClick={() => {
          const now = Date.now();
          if (now - lastTapRef.current < 320) {
            setHeartBurst(true);
            window.setTimeout(() => setHeartBurst(false), 850);
          }
          lastTapRef.current = now;
          const video = videoRef.current;
          if (!video) return;
          if (video.paused) void video.play().catch(() => setPlaying(false));
          else video.pause();
        }}
        aria-label={post.caption || 'PULSE community video'}
      />
      <div className="pulse-short-video-shade" />
      {heartBurst && <div className="pulse-short-video-heart-burst" aria-hidden="true"><Heart size={76} fill="currentColor" /></div>}
      <div className="pulse-short-video-topline">
        <span> PULSE VIDEO </span>
        <span className="pulse-short-video-live-dot" />
      </div>
      <button
        type="button"
        className="pulse-short-video-play"
        aria-label={playing ? 'Pause video' : 'Play video'}
        onClick={() => {
          const video = videoRef.current;
          if (!video) return;
          if (video.paused) void video.play().catch(() => setPlaying(false));
          else video.pause();
        }}
      >
        {playing ? <Pause size={22} /> : <Play size={22} />}
      </button>
      <button
        type="button"
        className="pulse-short-video-sound"
        aria-label={muted ? 'Turn sound on' : 'Mute video'}
        onClick={() => setMuted(value => !value)}
      >
        {muted ? <VolumeX size={19} /> : <Volume2 size={19} />}
      </button>
      <div className="pulse-short-video-copy">
        <button type="button" className="pulse-short-video-author" onClick={openAuthor} disabled={!author}>
          <span className="pulse-short-video-avatar">
            {post.authorPhotoURL
              ? <img src={post.authorPhotoURL} alt="" />
              : (post.authorName || 'P').slice(0, 1).toUpperCase()}
          </span>
          <strong>{post.authorName || 'PULSE member'}</strong>
          <small>@{post.authorUsername || 'member'}</small>
        </button>
        {author && author.uid !== currentUid && !following && (
          <button type="button" className="pulse-short-video-follow" onClick={() => onFollow(author.uid)}>
            <UserPlus size={14} /> Follow
          </button>
        )}
        {author && author.uid !== currentUid && following && (
          <span className="pulse-short-video-following"><Check size={14} /> Following</span>
        )}
        {post.caption && <p>{post.caption}</p>}
        <span className="pulse-short-video-audio">Original audio · PULSE</span>
      </div>
      <div className="pulse-short-video-actions">
        <PostActions
          postId={post.id}
          uid={currentUid}
          ownerUid={post.ownerUid}
          authorName={currentName}
          authorUsername={currentUsername}
        />
      </div>
    </article>
  );
}

export default function ShortVideoFeed({
  posts, currentUid, currentName, currentUsername, followingUids, people, ownProfile,
  onFollow, onOpenProfile,
}: Props) {
  const videoPosts = posts.filter(post => post.postType === 'video' && Boolean(post.mediaURL));

  return (
    <section className="pulse-short-video-feed" aria-label="PULSE short video feed">
      {videoPosts.map(post => {
        const author = post.ownerUid === currentUid
          ? ownProfile || undefined
          : people.find(person => person.uid === post.ownerUid);
        return (
          <ShortVideoCard
            key={post.id}
            post={post}
            currentUid={currentUid}
            currentName={currentName}
            currentUsername={currentUsername}
            following={followingUids.includes(post.ownerUid)}
            author={author}
            onFollow={onFollow}
            onOpenProfile={onOpenProfile}
          />
        );
      })}
      {videoPosts.length === 0 && (
        <div className="pulse-short-video-empty">
          <strong>Your next favourite video starts here</strong>
          <span>Videos from PULSE creators will appear in this feed. Publish a video or discover creators to get started.</span>
        </div>
      )}
    </section>
  );
}
