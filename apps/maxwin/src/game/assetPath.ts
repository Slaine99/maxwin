import { browser } from '$app/environment';
import { base } from '$app/paths';

export const assetPath = (path: string) => {
	const relativePath = path.replace(/^\/+/, '');
	/** Encode each path segment so filenames with spaces resolve reliably over HTTP(S). */
	const encoded = relativePath
		.split('/')
		.filter(Boolean)
		.map((segment) => encodeURIComponent(segment))
		.join('/');

	if (browser) {
		return new URL(encoded, document.baseURI).href;
	}

	if (base) {
		return `${base}/${encoded}`;
	}

	return `./${encoded}`;
};