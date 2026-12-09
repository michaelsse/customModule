import { Component, OnInit } from "@angular/core";
import { CommonModule } from "@angular/common";
import { TranslateModule } from "@ngx-translate/core";
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";
import { MatMenuModule } from "@angular/material/menu";
import { MatTooltipModule } from "@angular/material/tooltip";

interface ExternalLink {
	label: string;
	url: string;
	icon: string;
	translationKey: string;
}

interface QuerySegment {
	field: string;
	operator: string;
	term: string;
}

@Component({
	selector: "custom-external-search",
	standalone: true,
	imports: [CommonModule, TranslateModule, MatButtonModule, MatIconModule, MatMenuModule, MatTooltipModule],
	templateUrl: "./external-search.component.html",
	styleUrl: "./external-search.component.scss",
})
export class ExternalSearchComponent implements OnInit {
	hasQuery = false;
	isBrowseSearch = false;
	externalLinks: ExternalLink[] = [];

	ngOnInit(): void {
		this.checkWindowLocation();
	}

	// MODIFIED: To handle both advanced (comma-separated segments) and basic (single-term) queries.
	private checkWindowLocation(): void {
		const urlParams = new URLSearchParams(window.location.search);
		const query = urlParams.get("query"); // Get the single string value for 'query'
		const fnParam = urlParams.get("fn"); // Check for fn parameter

		// Check if this is a browse search
		if (fnParam === "BrowseSearch") {
			this.isBrowseSearch = true;
			this.hasQuery = false;
			this.externalLinks = [];
			return; // Exit early, don't process the query
		}
		
		if (query) {
			this.hasQuery = true;
			let queriesArray: string[];

			// Check if this is an advanced query by looking for the pattern "field,operator,term"
			// Advanced queries have at least 2 commas and typically contain semicolons or field names at start
			const isAdvancedQuery = this.isAdvancedQueryFormat(query);

			if (isAdvancedQuery) {
				// Advanced multi-part query string (segments separated by ';')
				queriesArray = query
					.split(";")
					.filter((segment) => segment.trim() !== "");
			} else {
				// Basic, single-term query - safely decode once, then it will be encoded when building URLs
				const decodedQuery = this.safeDecodeURIComponent(query.trim());
				queriesArray = [`any,contains,${decodedQuery}`];
			}

			if (queriesArray.length > 0) {
				this.buildExternalLinks(queriesArray);
			} else {
				this.hasQuery = false;
				this.externalLinks = [];
			}
		} else {
			this.hasQuery = false;
			this.externalLinks = [];
		}
	}

	ngOnDestroy(): void {}

	// Helper to safely decode URI components, avoiding errors with malformed sequences
	private safeDecodeURIComponent(str: string): string {
		try {
			return decodeURIComponent(str);
		} catch (e) {
			// If decoding fails (malformed URI), return the original string
			console.warn('Failed to decode URI component:', str, e);
			return str;
		}
	}

	// Helper to determine if query string is in advanced format
	private isAdvancedQueryFormat(query: string): boolean {
		// Advanced queries have the pattern: "field,operator,term" with known field names
		const knownFields = [
			'any',
			'title',
			'creator',
			'ftext',
			'holding_call_number',
			'isbn',
			'issn',
			'lds02',
			'lds03',
			'lds63',
			'ocolc',
			'sub',
		];

		// 1. Check if query contains semicolons (strong indicator of advanced multi-segment format)
		if (query.includes(';')) {
			return true;
		}

		// 2. Check for the strict "knownField,searchType,term" pattern
		const parts = query.split(',');
		
		// An advanced query must have at least 3 comma-separated parts (field, type, term)
		if (parts.length >= 3) {
			const potentialField = parts[0].trim().toLowerCase();
			
			// Must start with a known field
			if (knownFields.includes(potentialField)) {
				// This is a single advanced segment like 'title,exact,My Title'
				return true;
			}
		}

		// If it doesn't contain a semicolon AND doesn't strictly follow the
		// 'knownField,type,term' pattern, treat it as a basic single-term query.
		return false;
	}

	// HathiTrust's advanced search field can't handle multiple "ocr" type
	// params or the nested boolean expressions Primo's Natural Language /
	// Research Assistant modes generate (see buildHathiTrustUrl), so the
	// HathiTrust option is hidden entirely for those query types rather than
	// attempting to translate them.
	private isNaturalLanguageOrResearchAssistantSearch(): boolean {
		const urlParams = new URLSearchParams(window.location.search);
		return urlParams.get("isNLS") === "true" || urlParams.get("isRAsearch") === "true";
	}

	private buildExternalLinks(queries: string[]): void {
		const segments = this.parseQueries(queries);
		const suppressHathiTrust = this.isNaturalLanguageOrResearchAssistantSearch();

		this.externalLinks = [
			{
				label: "ATLA Database",
				url: this.buildAtlaUrl(segments),
				icon: "ebscohost",
				translationKey: "nui.customization.externalSearch.atla",
			},
			{
				label: "Google Scholar",
				url: this.buildGoogleScholarUrl(segments),
				icon: "gscholar",
				translationKey: "nui.customization.externalSearch.scholar",
			},
			...(suppressHathiTrust
				? []
				: [
						{
							label: "HathiTrust",
							url: this.buildHathiTrustUrl(segments),
							icon: "hathitrust",
							translationKey: "nui.customization.externalSearch.hathitrust",
						},
					]),
			{
				label: "Herrick District Library",
				url: this.buildHerrickUrl(segments),
				icon: "herrick_district_library",
				translationKey: "nui.customization.externalSearch.herrick",
			},
			{
				label: "Hope College Primo",
				url: this.buildHopePrimoUrl(segments),
				icon: "hopec",
				translationKey: "nui.customization.externalSearch.hopePrimo",
			},
			{
				label: "HWPEP Catalog",
				url: this.buildHwpepUrl(segments),
				icon: "hwpep",
				translationKey: "nui.customization.externalSearch.hwpep",
			},
			{
				label: "Internet Archive",
				url: this.buildInternetArchiveUrl(segments),
				icon: "internetarchive",
				translationKey: "nui.customization.externalSearch.internetArchive",
			},
			{
				label: "WorldCat",
				url: this.buildWorldCatUrl(segments),
				icon: "worldcat",
				translationKey: "nui.customization.externalSearch.worldcat",
			},
			{
				label: "YodAlpha",
				url: this.buildYodAlphaUrl(segments),
				icon: "yodalpha",
				translationKey: "nui.customization.externalSearch.yodalpha",
			}
		];
	}

	private limitSegmentsByWordCount(segments: QuerySegment[], maxWords: number): QuerySegment[] {
		const limitedSegments: QuerySegment[] = [];
		let wordCount = 0;
		
		for (const seg of segments) {
			const words = seg.term.split(/\s+/).length;
			if (wordCount + words <= maxWords) {
				limitedSegments.push(seg);
				wordCount += words;
			} else {
				console.log(`Stopped at ${limitedSegments.length} segments due to ${maxWords} word limit`);
				break;
			}
		}
		
		return limitedSegments.length > 0 ? limitedSegments : [segments[0]];
	}

	private parseQueries(queries: string[]): QuerySegment[] {
		const segments: QuerySegment[] = [];

		queries.forEach((query) => {
			const parts = query.split(',');
			
			if (parts.length < 3) {
				return; 
			}

			const field = parts[0].trim();

			let rawTermParts = parts.slice(2); 

			let operator = "AND";
			const potentialOp = rawTermParts[rawTermParts.length - 1]?.trim().toUpperCase();
			
			if (potentialOp === "AND" || potentialOp === "OR" || potentialOp === "NOT") {
				operator = potentialOp;
				rawTermParts = rawTermParts.slice(0, -1); 
			}

			const rawTerm = rawTermParts.join(',');
			
			const term = this.safeDecodeURIComponent(rawTerm.trim());

			if (term.length > 0) {
				segments.push({
					field: field,
					operator: operator,
					term: term,
				});
			}
		});

		return segments;
	}

	// Helper method to safely encode search terms for URLs
	private encodeSearchTerm(term: string): string {
		return encodeURIComponent(term);
	}

	private buildAtlaUrl(segments: QuerySegment[]): string {
		const base =
			"https://login.westernsem.idm.oclc.org/login?url=https://search.ebscohost.com/login.aspx?direct=true&db=lsdar&db=rvh&db=oah&type=1&searchMode=And&site=ehost-live&scope=site";

		const queryParts = segments
			.map((seg, index) => {
				const prefix = this.mapFieldToAtla(seg.field);
				const operator = index > 0 ? `+${segments[index - 1].operator}+` : "";
				return `${operator}${prefix}+${this.encodeSearchTerm(seg.term).replace(/%20/g, "+")}`;
			})
			.join("");

		return `${base}&bquery=${queryParts}`;
	}

	private buildGoogleScholarUrl(segments: QuerySegment[]): string {
		const base = "https://scholar.google.com/scholar";

		const queryTerms = segments
			.map((seg, index) => {
				const operator = index > 0 ? ` ${segments[index - 1].operator} ` : "";
				return `${operator}${seg.term}`;
			})
			.join("");

		return `${base}?q=${encodeURIComponent(queryTerms)}`;
	}

	// Primo's Natural Language mode can produce a term shaped like
	// "(Karl Barth theology) OR (Karl Barth God) OR (Barth doctrine of God)" -
	// several rephrasings of one concept joined by OR. HathiTrust treats an
	// unquoted "(word word word)" group as an AND of individual words,
	// expanded across every underlying Solr subfield for that type (title_ab,
	// title_a, titleProper, series, series2, ...). Several such OR'd groups
	// multiplied across those subfields produces a query so long Solr's
	// parser runs out of input and throws a syntax error. Quoting each group
	// forces phrase search instead and avoids the explosion.
	private simplifyNaturalLanguageTerm(term: string): string {
		const orGroupPattern = /^\s*\([^()]+\)(\s+OR\s+\([^()]+\))*\s*$/i;

		if (!orGroupPattern.test(term)) {
			return term;
		}

		return term
			.split(/\s+OR\s+/i)
			.map((group) => group.trim().replace(/^\(/, "").replace(/\)$/, "").trim())
			.map((phrase) => `"${phrase}"`)
			.join(" OR ");
	}

	// HathiTrust's advanced search takes parallel lookfor[]/type[] arrays plus
	// n-1 bool[] operators joining consecutive segments, grouped by param name
	// (all lookfor[], then all type[], then all bool[]) rather than interleaved.
	private buildHathiTrustUrl(segments: QuerySegment[]): string {
		const base = "https://catalog.hathitrust.org/Search/Home?adv=1&setft=true&ft=ft";

		if (segments.length === 0) {
			return `${base}&lookfor%5B%5D=&type%5B%5D=all`;
		}

		const mapped = segments.map((seg) => ({
			fieldType: this.mapFieldToHathi(seg.field),
			term: this.simplifyNaturalLanguageTerm(seg.term),
			operator: seg.operator,
		}));

		// Primo's Natural Language mode often repeats the identical expanded
		// term across several fields (desc, general, toc, ...) that all fall
		// back to HathiTrust's generic "ocr" type. Sending the same (type,
		// term) pair more than once just multiplies the explosion above for
		// no benefit, so keep only the first occurrence of each pair.
		const seen = new Set<string>();
		const dedupedSegments = mapped.filter(({ fieldType, term }) => {
			const key = `${fieldType}::${term.toLowerCase()}`;
			if (seen.has(key)) {
				return false;
			}
			seen.add(key);
			return true;
		});

		const lookforParams = dedupedSegments
			.map(({ term }) => `lookfor%5B%5D=${this.encodeSearchTerm(term)}`)
			.join("&");

		const typeParams = dedupedSegments
			.map(({ fieldType }) => `type%5B%5D=${fieldType}`)
			.join("&");

		const boolParams = dedupedSegments
			.slice(0, -1)
			.map(({ operator }) => `bool%5B%5D=${operator}`)
			.join("&");

		const parts = [lookforParams, typeParams, boolParams].filter((p) => p.length > 0);

		return `${base}&${parts.join("&")}`;
	}

	private buildHerrickUrl(segments: QuerySegment[]): string {
		const base = 'https://herrickdl.bibliocommons.com/v2/search?searchType=bl&suppress=true';
		
		let url = base;
		let queryParts = '';
		
		for (let i = 0; i < segments.length; i++) {
			const seg = segments[i];
			const prefix = this.mapFieldToHerrick(seg.field);
			const operator = i > 0 ? `+${segments[i - 1].operator}%20` : '';
			const part = `${operator}${prefix}%3A(${this.encodeSearchTerm(seg.term)})`;
			
			const testUrl = `${url}&query=(${queryParts}${part}+AND)`;
			
			if (testUrl.length > 900) {
				console.log(`Herrick URL truncated at segment ${i} due to 900 char limit`);
				break;
			}
			
			queryParts += part;
		}
		
		return `${url}&query=(${queryParts})`;
	}

	private buildHopePrimoUrl(segments: QuerySegment[]): string {
		const base =
		"https://col-hope.primo.exlibrisgroup.com/nde/search?vid=01COL_HOPE:NDE&facet=tlevel,include,available_p&tab=Everything&search_scope=MyInst_and_CI";
		
		const urlParams = new URLSearchParams(window.location.search);
		const originalQuery = urlParams.get("query");
		const originalMode = urlParams.get("mode") || "simple";
		
		if (originalQuery) {
			return `${base}&mode=${originalMode}&query=${originalQuery}`;
		}
		
		const queryParams = segments
		.map((seg) => {
			return `query=${seg.field},contains,${this.encodeSearchTerm(seg.term)},${seg.operator}`;
		})
		.join("&");
		
		return `${base}&${queryParams}`;
	}

	private buildHwpepUrl(segments: QuerySegment[]): string {
		const base = 'https://catx.hope.edu/hwpep/Search/Results';
		
		if (segments.length === 0) {
			return `${base}?type=AllFields&lookfor=`;
		}
		
		if (segments.length === 1) {
			const fieldType = this.mapFieldToHwpep(segments[0].field);
			return `${base}?type=${fieldType}&lookfor=${this.encodeSearchTerm(segments[0].term)}`;
		}
		
		let url = `${base}?join=AND`;
		
		segments.forEach((seg, index) => {
			const fieldType = this.mapFieldToHwpep(seg.field);
			url += `&lookfor${index}[]=${this.encodeSearchTerm(seg.term)}`;
			url += `&type${index}[]=${fieldType}`;
			
			if (index < segments.length - 1) {
				url += `&bool${index}[]=${seg.operator}`;
			}
		});
		
		url += `&illustration=-1&daterange[]=publishDate&publishDatefrom=&publishDateto=`;
		
		return url;
	}

	private buildInternetArchiveUrl(segments: QuerySegment[]): string {
		const base = "https://archive.org/search";
 
		const queryTerms = segments
			.map((seg, index) => {
				const operator = index > 0 ? ` ${segments[index - 1].operator} ` : "";
				return `${operator}${seg.term}`;
			})
			.join("");
 
		// Public domain cutoff: Dec 31 of the year 96 years ago
		const publicDomainEndYear = new Date().getFullYear() - 96;
		const dateRange = `0001-01-01 TO ${publicDomainEndYear}-12-31`;
 
		const query = `(${queryTerms}) AND date:[${dateRange}]`;
 
		return `${base}?query=${encodeURIComponent(query)}&tab=texts`;
	}
	
	private buildWorldCatUrl(segments: QuerySegment[]): string {
		const base = 'https://westerntheolseminary.on.worldcat.org/search?&databaseList=143,233,2013,638,283&scope=0&clusterResults=false&se=nodgr&sd=desc&qt=sort_nodgr_desc';
		
		const limitedSegments = this.limitSegmentsByWordCount(segments, 40);
		
		const queryParts = limitedSegments.map((seg, index) => {
			const prefix = this.mapFieldToWorldCat(seg.field);
			const operator = index > 0 ? `%20${limitedSegments[index - 1].operator}%20%20` : '';
			const term = this.normalizeOclcTerm(seg.field, seg.term);
			return `${operator}${prefix}:${this.encodeSearchTerm(term)}`;
		}).join('');
		
		return `${base}&queryString=${queryParts}`;
	}

	private buildYodAlphaUrl(segments: QuerySegment[]): string {
		const base = "https://www.yodalpha.com/search";

		const queryTerms = segments
			.map((seg, index) => {
				const operator = index > 0 ? ` ${segments[index - 1].operator} ` : "";
				return `${operator}${seg.term}`;
			})
			.join("");

		return `${base}?q=${encodeURIComponent(queryTerms)}`;
	}

	private mapFieldToAtla(field: string): string {
		const mapping: { [key: string]: string } = {
			any: "TX",
			creator: "AU",
			isbn: "IB",
			issn: "IS",
			title: "TI",
			sub: "SU",
		};
		return mapping[field] || "TX";
	}
	
	private mapFieldToHathi(field: string) : string {
		const mapping: { [key: string]: string } = {
				any: "ocr",
				creator: "author",
				isbn: "isn",
				issn: "isn",
				ocolc: "isn",
				sub: "subject",
				title: "title",
		};
		return mapping[field] || "all";
	}

	private mapFieldToHerrick(field: string): string {
		const mapping: { [key: string]: string } = {
			any: "anywhere",
			creator: "contributor",
			isbn: "identifier",
			issn: "identifier",
			sub: "subject",
			title: "title",
		};
		return mapping[field] || "anywhere";
	}
	
	private mapFieldToHwpep(field: string): string {
		const mapping: { [key: string]: string } = {
			any: 'AllFields',
			creator: 'Author',
			issn: 'ISN',
			isbn: 'ISN',
			sub: 'Subject',
			title: 'Title',
		};
		return mapping[field] || 'AllFields';
	}

	private mapFieldToWorldCat(field: string): string {
		const mapping: { [key: string]: string } = {
			any: "kw",
			creator: "au",
			ftext: "kw",
			holding_call_number: 'kw',
			isbn: "bn",
			issn: "n2",
			lds02: "kw",
			lds03: "se",
			lds63: "su",
			ocolc: "no",
			sub: "su",
			title: "ti",
		};
		return mapping[field] || "kw";
	}

	// Strip the "(OCoLC)" prefix from an OCLC number term, leaving only the numeric ID.
	// Handles both "ocolc,contains,(OCoLC)12345" and "ocolc,exact,(OCoLC)12345" forms.
	private normalizeOclcTerm(field: string, term: string): string {
		if (field === "ocolc") {
			return term.replace(/^\(OCoLC\)/i, "");
		}
		return term;
	}

	getIconPath(iconName: string): string {
		const icons: { [key: string]: string } = {
			ebscohost:
				"M15.27 5.173c0 2.857-3.27 5.173-3.27 5.173S8.731 8.03 8.731 5.173 12 0 12 0s3.269 2.316 3.269 5.173zM15.27 18.827C15.27 21.684 12 24 12 24s-3.269-2.316-3.269-5.173 3.27-5.172 3.27-5.172 3.268 2.316 3.268 5.172zM18.827 15.27c-2.856 0-5.172-3.27-5.172-3.27s2.316-3.269 5.172-3.269S24 12.001 24 12.001s-2.316 3.268-5.173 3.268zM5.173 15.27C2.316 15.27 0 12 0 12s2.316-3.269 5.173-3.269 5.173 3.27 5.173 3.27-2.316 3.268-5.173 3.268zM16.765 3.054h4.238v4.238h-4.238zM2.997 3.054h4.238v4.238H2.997zM16.765 16.708h4.238v4.239h-4.238zM2.997 16.708h4.238v4.239H2.997z",
			gscholar:
				'M18.308 13.985s0 .004.005.004c.43.91.674 1.926.674 2.999a6.994 6.994 0 1 1-13.315-2.994 6.821 6.821 0 0 1 .965-1.5 6.98 6.98 0 0 1 5.358-2.496c1.573 0 3.025.52 4.196 1.4a7.174 7.174 0 0 1 1.864 2.1c.094.159.178.327.258.491zm1.236-.881a8.493 8.493 0 0 0-15.109 0L0 9.496 11.99 0l11.99 9.496-4.436 3.612Z',
			hathitrust:
				'M 8.8497226,7.6105651 H 7.6997295 V 8.9194962 H 8.8497226 Z M 19.086353,1.7877958 18.902293,1.5570794 18.607489,1.5719474 c -0.03692,0.00154 -3.630964,0.1568871 -5.075761,-1.28842298 L 13.24769,0 8.2939524,2.283067 A 6.6395054,6.6395054 0 0 0 4.4440647,8.2975873 v 7.6264587 q -0.060499,10e-4 -0.1189471,0.0015 c -0.8023804,0 -1.5811765,-0.156888 -2.3148546,-0.467586 L 1.4796152,15.233435 1.031,16.29268 1.5616477,16.517244 a 7.0496679,7.0496679 0 0 0 2.7619317,0.557308 q 0.060499,0 0.1189472,-0.0015 v 3.802207 c 0,1.651416 1.3073929,3.018283 2.9142045,3.046994 h 0.055885 A 2.9480429,2.9480429 0 0 0 9.49214,23.071166 2.9429159,2.9429159 0 0 0 10.38168,20.953702 H 9.2311737 c 0,0.492195 -0.1938018,0.953628 -0.5444907,1.297139 A 1.809842,1.809842 0 0 1 7.3777519,22.772222 C 6.3938746,22.754277 5.5925197,21.902165 5.5925197,20.87317 V 16.959194 A 7.1778437,7.1778437 0 0 0 7.6002651,16.27371 11.279469,11.279469 0 0 0 6.8486423,20.320476 v 0.639341 h 1.1505058 v -0.639341 c 0,-2.193344 0.6680522,-4.229801 1.9882627,-6.067329 q 0.061525,-0.08254 0.1220242,-0.16509 0.269169,-0.362481 0.571664,-0.712658 c 1.093083,-1.264326 2.201547,-2.03338 2.586074,-2.281529 a 5.3321124,5.3321124 0 0 0 1.994928,0.847499 l 0.376324,0.07691 0.216361,-0.317876 c 0.0082,-0.01077 0.805969,-1.179217 1.996466,-2.342028 1.055655,-1.0315586 2.646573,-2.2748637 4.224673,-2.3327992 l 1.13615,-0.041529 -4.12726,-5.1977842 z M 15.138539,10.726775 C 13.105159,10.132039 12.495042,8.3760309 12.469407,8.3011762 l -1.094621,0.3553033 c 0.01948,0.059473 0.285575,0.844422 1.004898,1.6488535 A 13.894255,13.894255 0 0 0 9.151192,13.451792 5.9371021,5.9371021 0 0 1 5.5940578,15.78818 V 8.2960492 c 0,-2.127718 1.2484321,-4.079066 3.1823482,-4.9701441 l 4.248771,-1.9590386 c 1.616553,1.279707 4.412323,1.3678919 5.336727,1.3586633 l 2.627603,3.3100113 c -2.736296,0.7275257 -5.110624,3.6847973 -5.852506,4.6896959 z',
			hopec:
				"M23.6 16.6 15.8 6l-1.4-2A3 3 0 0 0 9.9 4L.6 16.2c-.7.9-.8 2.2-.4 3.1a3 3 0 0 0 2.6 1.8h18.5c.5 0 .9-.1 1.3-.4.3-.2.7-.5.9-.9.6-.9.7-2.3 0-3.2m-6.2-5.9-.5.3v-.6h.4c.7.1 1 .9 1.2 1.5v.5c-.3.1-.6 0-.8 0l-.4-.6.5-.3a2 2 0 0 0-.4-.8M5.4 20.4h-3C1.6 20.2 1 19.6.8 19c-.3-.7-.2-1.7.3-2.2l1.7-2.3.4 1c-.7.9-1.4 1.8-1 3 .4 1.5 2 1.8 3.2 2zm-.8-3V17l.2-.1c.2-.9-.2-1.7 0-2.5 0-.2.4-.5 0-.7l-.3.2c-.4.3-1 0-1.4.2V14l7.4-9.7c.5-.6 1.3-.8 2-.6.6.1 1.1.4 1.5 1l4 5.5c-.4-.3-.7-.5-1.2-.4-.3 0-.5.4-.6.7v.7l-.2.2L14.8 9v-.1c0-.2 0-.5-.3-.5l-.7-1.6-.2-.5-.1-.1-.7-1.5-.1-.4c-.3 0-.7.1-.9.4 0 .1 0 .3.2.4l.5 1.5c0 .2 0 .4.2.6l.7 1.8c0 .2 0 .5.2.6l1 2.5-8.7 4.7-1.3.6m5.2.3c-1 .4-2.2.4-3.2.2L9.8 16a6 6 0 0 0 0 1.7M23 19.1c-.2.5-.7 1-1.2 1.2l-1.1.2H6.3v-.1c1.4-.3 2.6-.7 3.9-1.2.1.4.4.8.8 1h.2a7.8 7.8 0 0 0 3.3-3c.3-.4.8-.6 1-1v-.4l-.5.2c-1.3.4-2.4-.6-3.8-.3l-1.1.2L15 13l1.2 2.6.2.5h.1l.8 1.8.2.4.7 1.4.1.4c.4 0 .7-.2 1-.4l-.3-.4-.5-1.3c.1-.2 0-.4-.1-.6h-.1l-.7-1.8-.1-.5h-.1l-1-2.8s.2-.2.3-.1c.4.5.9 1 1.6.9.3 0 .6-.4.6-.7.1-.4 0-.8-.1-1.2l4.2 5.7c.3.6.4 1.5.1 2.2",
			hwpep:
				"M4.3 15.5V7.1l2-1c1.6-.7 2-.9 2.1-.8l-2 18.6H4.3ZM7.6 24v-.3A16209.8 16209.8 0 0 1 9.4 5v-.2l.7-.3.7-.3v2a5886.5 5886.5 0 0 0-.5 17.2v.6H7.5Zm4.2-6.9V3.6l1-.4 1-.5v.1a15874.6 15874.6 0 0 1 1.4 21v.2h-3.5ZM17 23a2489 2489 0 0 0-2-20.7L19.5 0v24h-2.5z",
			internetarchive:
				"M22.7 22.9V24H1.5v-1.1zm-.9-1.7v1.4H2.3v-1.4zM4.3 6.2h.3v2l.2 3v3l-.1 3.6v2.5H2.8l-.1-2.5-.1-3.6v-6l.2-2H3Zm16.8 0h.2l.1 2 .2 3v3l-.2 3.6v2.5h-1.8l-.2-2.5V8.2l.1-2h.3Zm-11.7 0h.2l.1 2 .1 3v6.6l-.1 2.5H7.9l-.2-2.5-.1-3.6v-3l.1-3 .1-2h.3Zm6.4 0h.2l.1 2 .2 3v3l-.2 3.6v2.5h-1.8l-.2-2.5V8.2l.1-2h.3Zm6-2.6v2H2.3v-2ZM11.8 0l10.3 2.3-.4.8H2.1l-.6-.6Z",
			herrick_district_library:
				"M 10.863933,0.21881152 C 9.7128256,0.43001954 8.8783601,1.217453 8.5614619,2.3915048 c -0.080431,0.2979421 -0.072331,0.9922988 0.015377,1.3204115 0.1436289,0.5372263 0.4065949,0.9893623 0.7862339,1.3517419 0.3685698,0.3518477 0.7080562,0.5514964 1.1745752,0.6908105 0.318364,0.095072 0.947791,0.1295775 1.281968,0.070303 1.064692,-0.1889048 1.921022,-0.9610474 2.236165,-2.0163785 0.104105,-0.3486196 0.129074,-0.9281063 0.05654,-1.3134584 C 13.91092,1.4242001 13.134781,0.59060911 12.042539,0.27192133 11.826253,0.20882273 11.097391,0.17597423 10.863881,0.21883103 m 0.01127,0.96824557 C 10.317258,1.3383342 9.8863366,1.6908514 9.6358716,2.2007969 9.2769785,2.9315411 9.4163854,3.7675049 9.9946986,4.352506 10.354468,4.716443 10.736916,4.8856892 11.250613,4.9083437 11.624492,4.9248477 11.830948,4.8799757 12.188223,4.7048506 13.150001,4.2333479 13.50833,2.978958 12.946865,2.0491283 12.723832,1.6797895 12.315681,1.3568796 11.895789,1.217559 11.615365,1.124548 11.156329,1.110815 10.875144,1.18707 m 7.402626,3.7576482 c -1.95952,0.1261181 -3.769304,0.6595929 -5.22484,1.5401568 -0.208769,0.1262895 -0.438986,0.273239 -0.511608,0.3265547 -0.07263,0.053289 -0.191021,0.1402817 -0.263146,0.1932461 -0.236937,0.1740913 -0.539811,0.4336838 -0.784795,0.6726763 L 11.252334,7.9124741 11.14773,7.832693 C 11.090199,7.7888153 11.033615,7.7367721 11.021997,7.717054 10.981434,7.648275 10.352872,7.161806 10.032542,6.9512741 8.6334884,6.0317711 6.681839,5.4731496 4.868271,5.4730568 c -0.3382934,0 -0.3981177,0.00775 -0.5287823,0.068605 C 4.1658416,5.622531 4.0254936,5.755131 3.9355052,5.9233498 L 3.8706165,6.044649 v 4.768147 c 0,5.12319 -0.0053,4.923633 0.1521128,5.560392 0.5011102,2.025161 2.1624199,3.553023 4.9445517,4.547435 l 0.2258492,0.08072 0.00888,1.133639 c 0.00875,1.113604 0.010142,1.13608 0.07617,1.270178 0.1689545,0.342953 0.4979144,0.517335 0.9145448,0.484852 0.978692,-0.07634 2.811593,-0.515957 4.021092,-0.964421 1.650984,-0.612203 2.879902,-1.351046 3.845827,-2.312161 0.561405,-0.558621 0.92173,-1.055709 1.244467,-1.716791 0.227758,-0.466579 0.345512,-0.796681 0.455312,-1.276402 0.167276,-0.730685 0.161497,-0.497995 0.161497,-6.501431 V 5.571032 L 19.832363,5.3978819 C 19.735709,5.208858 19.529054,5.0264354 19.348745,4.9709258 c -0.142371,-0.043812 -0.616869,-0.05541 -1.071,-0.02618 M 17.82294,5.9297396 c -2.340913,0.2547806 -4.249081,1.0756057 -5.701006,2.4524147 l -0.258008,0.2446597 0.173886,0.2406031 c 0.0956,0.1323679 0.17981,0.2346845 0.187055,0.2274068 0.0073,-0.00723 0.01333,0.00331 0.01345,0.023463 1.21e-4,0.020216 0.04633,0.1092957 0.10268,0.198058 0.289251,0.4556289 0.508533,0.9458231 0.632709,1.4143971 l 0.08004,0.302137 0.0085,5.015915 0.0085,5.015943 -0.0755,0.154313 c -0.08119,0.165958 -0.185591,0.268686 -0.377193,0.371155 -0.09927,0.05309 -0.165171,0.06403 -0.370188,0.06131 -0.276639,-0.0041 -1.085316,-0.13747 -1.658552,-0.274471 -0.204812,-0.04893 -0.39078,-0.08899 -0.413256,-0.08899 -0.03394,0 -0.04083,0.138353 -0.04083,0.81669 0,0.449206 0.0068,0.82347 0.01504,0.831741 0.0224,0.02234 0.663583,-0.07934 1.246701,-0.197799 1.637164,-0.332533 3.166636,-0.872849 4.270497,-1.508613 2.06524,-1.189422 3.14082,-2.707044 3.298971,-4.654763 0.01923,-0.236354 0.03022,-2.253767 0.03022,-5.532017 V 5.8832641 l -0.403453,0.00331 c -0.221893,0.002 -0.568511,0.02121 -0.77024,0.043215 m -12.9910441,5.1216119 0.00908,4.646987 0.063696,0.269773 c 0.2041956,0.864609 0.5683912,1.525137 1.2075298,2.190032 0.4804507,0.499825 1.2534485,1.029277 2.054032,1.406913 0.3031318,0.143013 0.9485207,0.402606 1.0008422,0.402606 0.016107,0 0.031285,-1.670993 0.037912,-4.17396 0.011931,-4.537692 0.00266,-4.283733 0.1758212,-4.892854 0.1656805,-0.58359 0.5518535,-1.3216968 1.0555159,-2.0173789 L 10.611669,8.6413623 10.400873,8.4462008 C 9.0987744,7.240666 7.3404906,6.5651198 5.1389853,6.4245998 l -0.316136,-0.020215 0.00908,4.6469932 M 11.091757,9.5895648 c -0.154725,0.2168684 -0.479425,0.7673302 -0.587733,0.9964422 -0.124758,0.2639 -0.217603,0.53488 -0.285646,0.833676 l -0.06562,0.288112 -0.0098,4.288222 -0.0098,4.288219 0.492574,0.119132 c 0.540897,0.130836 0.684679,0.15986 1.17549,0.237296 l 0.330803,0.05223 -0.0081,-4.74194 -0.0081,-4.741947 -0.07962,-0.293422 C 11.946218,10.584481 11.707903,10.085631 11.464946,9.7202028 11.225807,9.3605208 11.24931,9.3687396 11.09171,9.5895981",
			worldcat:
				"M11.7 15c.5-.6 1.4-.7 2-.2.6.5.7 1.5.2 2.1 0 0-.8 1-1.4 1.4-3.7 3.4-7.2 1.8-9.2.5C2.3 18.3.5 17 .5 17c-.6-.5-.7-1.4-.2-2a1.4 1.4 0 0 1 2-.3s1.7 1.3 2.5 1.8c1.3.6 3.5 2 6-.4l.9-1m3.6-2.7a1.5 1.5 0 0 1 .4-2.1c.7-.5 1.6-.2 2 .5l.9 1.8c1.8 4.7-.8 7.6-2.6 9.2-.7.7-2.6 2-2.6 2a1.4 1.4 0 0 1-2-.4c-.4-.7-.2-1.6.4-2 0 0 1.8-1.3 2.5-2 1-1 3-2.7 1.6-5.8l-.6-1.2M13.9 8A1.4 1.4 0 0 1 12 6.9c-.2-.8.3-1.6 1-1.9l2-.2c4.9-.4 6.8 3 7.7 5.3l1 3.2c.3.8-.2 1.6-1 1.8-.7.2-1.5-.2-1.7-1l-1-3c-.6-1.4-1.6-3.8-4.9-3.4-.9.1-1.3.3-1.3.3M9.5 8c0 .9-.8 1.5-1.6 1.4-.8 0-1.4-.7-1.3-1.6l.3-2C8.2 1 12 .2 14.3 0h3.3c.8.1 1.4.8 1.4 1.6-.1.9-.8 1.5-1.6 1.4h-3c-1.5.2-4 .4-4.7 3.7l-.2 1.4M8 12.4c.7.3 1.1 1.2.8 2-.3.7-1.1 1-1.9.8l-1.7-1c-4.2-2.7-3.7-6.6-3.2-9l1-3.3C3.4 1.2 4.2.8 5 1.1c.7.3 1 1.2.8 2 0 0-.8 2-1 3-.2 1.4-.8 4 2.1 5.7l1.2.6",
			yodalpha:
				"M22.1 18q-.6.3-.2.8.5.1.5-.4-.1-.7.5-.4.5.6-.5 1-.9.6-.7 1.1t.9.2q.4-.3.6 0t.6 0q.3-.2.1-.2l-.1-1q0-1-.3-1.1-.6-.4-1.4 0m1 1.4q0 .7-.6.6-.2-.2.1-.8.5-.5.5.2m-6.5-1.5h-1.1v3.6h.3q.5.2.4-.6t.3-.6q.6.3 1-.1.7-1.1 0-2.2-.5-.4-1-.1m.4.4c.2.4.1 1.6-.2 1.8q-.6.4-.6-1 0-1 .5-1 .1 0 .3.2M4 18c-.6.5-.7 1.6 0 2.2q.3.4.8.3 1-.1 1-1.3 0-.6-.3-1-.7-.5-1.4-.2m1 .3.1 1c0 1-.5 1.6-.8.8-.1-.4 0-1.7.1-2q.3-.3.6.2m13.7.3v1.8h.8v-1l.1-1.1q.6-.5.5 1v1.1h.8v-1q0-.9-.2-1.2c-.2-.3-.8-.4-1-.2q-.2.4-.3-.5t-.3-.7h-.4zm-4.9 0v1.8h.9v-1.8l-.1-1.8h-.8zm-3-.7-.9 1.9-.3.6h.4q.3 0 .2-.1v-.5q.1-.4.8-.4.7-.1.8.4l.2.5.5.1h.6l-.6-1.3-.9-1.8-.2-.6zm.6.8.2.5h-1.2l.2-.5.3-.6q.2-.3.5.6m-3.3-1.2v.6l-.3-.1q-.8-.4-1.3.5c-.5 1.2.3 2.5 1.3 1.9q.4-.3.3 0 0 .2.2.1h.5q.4 0 .1-.2l-.1-1.9v-1.6h-.4q-.5-.2-.3.7m-.1.8c.2.3.1 1.7-.2 2q-.6.1-.6-1.2V18q.4-.1.8.1M.2 17q.1.4.7 1.2.6.9.4 1.6v.6h.6l.5-.1-.2-.7q0-.6.6-1.6t.8-1.1l-.2-.1q-.5 0-.3.1c0 .2-.8 1.8-1 1.8 0 0-.9-1.6-.8-1.8l-.6-.1q-1 0-.5.2M12 4.7Q9.5 6 9.8 10.2q0 1.2.3 2c.5 1.7 2 2.5 3.5 2.2q1.3-.2 2.4-2l.5-1 .4 1.4.3 1.4h1.1l1.1-.1q0-.2-.2-.3-.4.2-1-2.4c-.6-2-.6-2 0-3.8l1.2-2.8-.8-.1h-.8l-.1.6L17 7l-.4-.7q-.4-.7-.7-1c-.8-1-2.6-1.2-4-.6m2.7.7q1.1.8 1.5 3.5c0 .6 0 .9-.4 1.8q-1 2.9-2.5 2.8-1.8 0-1.8-4 0-3.8 1.7-4.3.8-.1 1.5.2M3.3 5Q2.1 6.5 2.8 8c.3.7.6.9 2.1 1 1.5.2 2 .4 2.3 1s0 2-.5 3.1l-.3.9a14 14 0 0 0 1.8-3.6c.7-1.8.5-3.6-.3-4.1q-.5-.3-1.8-.6-2.2-.4-2.2-1t-.6 0",
		};
		return icons[iconName] || icons["database"];
	}
}