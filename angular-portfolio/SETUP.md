# Portfolio Setup Instructions

## Assets

- Resume: `src/assets/jaghanvishwanathana.pdf`
- Portrait and skill logos: `public/jg/img/`

## Development

```bash
cd angular-portfolio
npm install
ng serve
```

Navigate to `http://localhost:4200/`

## Build for Production

```bash
ng build --configuration production
```

The build artifacts will be stored in the `dist/angular-portfolio/` directory.

## Deployment

For GitHub Pages deployment:
1. Build the project: `ng build --configuration production --base-href /jaghan.com/`
2. Copy the `CNAME` file from root to `dist/angular-portfolio/`
3. Deploy the `dist/angular-portfolio/` folder contents to your GitHub Pages repository

## Notes

- Contact form integrates with Google Sheets (existing script URL is configured)
- Jobs, skills and projects are in `public/jg/js/site.js`; see README.md
