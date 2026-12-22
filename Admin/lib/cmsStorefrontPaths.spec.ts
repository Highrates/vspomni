import { describe, expect, it } from 'vitest';
import { cmsStorefrontPaths, cmsStorefrontTags } from './cmsStorefrontPaths';

describe('cmsStorefrontPaths', () => {
  it('сбрасывает публичный путь /article/cashback', () => {
    expect(cmsStorefrontPaths('cashback')).toEqual(['/article/cashback']);
    expect(cmsStorefrontTags('cashback')).toEqual(['cms', 'cms:cashback']);
  });

  it('без slug сбрасывает все CMS-страницы витрины', () => {
    expect(cmsStorefrontPaths()).toContain('/article/cashback');
    expect(cmsStorefrontPaths()).toContain('/article/privacy');
    expect(cmsStorefrontTags()).toEqual(['cms']);
  });
});
