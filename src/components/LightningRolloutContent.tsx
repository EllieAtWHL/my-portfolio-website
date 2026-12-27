'use client';

import Image from 'next/image';
import { Card } from '@/components/Card';

export default function LightningRolloutContent() {
  const blogPosts = [
    {
      id: 'part-1',
      title: 'How To Persuade Your Business To Let Lightning Strike',
      subtitle: 'Part 1: Discovery Phase',
      description:
        'Before starting the Salesforce migration from Classic to Lightning, you need buy-in from all levels of the business. This guide can provide ideas on how to achieve that.',
      image: '/salesforce/lightning-rollout/lightning.jpeg',
      originalPostDate: 'April 2020',
      originalUrl: 'https://medium.com/@eleanormatthewman/salesforce-lightning-rollout-dbe57d8d3670',
      slug: 'part-1',
    },
    {
      id: 'part-2',
      title: 'Running the Migration Project',
      subtitle: 'Part 2: Implementation Phase',
      description:
        'This guide can provide you with the information you need to successfully complete the steps needed to migrate from Salesforce Classic to Lightning.',
      image: '/salesforce/lightning-rollout/lightningReadinessReport.gif',
      originalPostDate: 'April 2020',
      slug: 'part-2',
    },
    {
      id: 'part-3',
      title: "We've Migrated to Lightning, Now What?",
      subtitle: 'Part 3: Post-Migration Phase',
      description:
        'This guide walks you through the steps you can take after migration to ensure that it is adopted by users successfully.',
      image: '/salesforce/lightning-rollout/lightning.jpeg',
      originalPostDate: 'April 2020',
      slug: 'part-3',
    },
  ];

  return (
    <div className="lightning-rollout-container">
      <div className="page-header">
        <h1 className="page-title">Salesforce Lightning Rollout Series</h1>
        <p className="page-subtitle">
          A comprehensive 3-part guide to successfully migrating from Salesforce Classic to Lightning
        </p>
      </div>

      <Card variant="highlight" padding="md">
        <p>
          I am currently working on my third roll-out of Lightning and so am sharing some of my learnings to help ensure
          yours goes smoothly. Everything I speak about below are things that have worked for me, however, that
          doesn&apos;t mean it is the only way to do it. As with most things Salesforce, there are multiple ways of
          doing things, these are the way I found to be successful.
        </p>
      </Card>

      <div className="blog-posts-grid">
        {blogPosts.map((post, index) => (
          <Card key={post.id} variant="accent" padding="md" clickable className="blog-post-card">
            <div className="post-image-container">
              <Image
                src={post.image}
                alt={post.title}
                fill
                sizes="(min-width: 768px) 50vw, 100vw"
                className="post-image"
                // The first card is the page's largest above-the-fold image.
                loading={index === 0 ? 'eager' : undefined}
                // next/image's optimizer drops a GIF's animation, so the animated one is served as-is.
                unoptimized={post.image.endsWith('.gif')}
              />
            </div>

            <div className="post-content">
              <div className="post-meta">
                <span className="post-subtitle">{post.subtitle}</span>
              </div>

              {/* The title link stretches over the whole card (.stretched-link,
                  main-theme.css), so the card has one link, named by its title,
                  and "Read Part N" below is text. */}
              <h2 className="post-title">
                <a href={`/salesforce/lightning-rollout/${post.slug}`} className="post-link stretched-link">
                  {post.title}
                </a>
              </h2>

              <p className="post-description">{post.description}</p>

              <div className="post-footer">
                <span className="read-more-link">Read Part {post.id.split('-')[1]} →</span>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
