/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Segoe UI Variable Text"', '"Segoe UI"', '"PingFang SC"', '"HarmonyOS Sans SC"', '"MiSans"', '"Microsoft YaHei UI"', '"Microsoft YaHei"', 'sans-serif'],
        display: ['"Segoe UI Variable Display"', '"Segoe UI"', '"PingFang SC"', '"HarmonyOS Sans SC"', '"MiSans"', '"Microsoft YaHei UI"', '"Microsoft YaHei"', 'sans-serif'],
      },
      animation: {
        'spin-slow': 'spin 24s linear infinite',
        'blob-1': 'blob1 18s ease-in-out infinite',
        'blob-2': 'blob2 22s ease-in-out infinite',
        'blob-3': 'blob3 26s ease-in-out infinite',
      },
      keyframes: {
        blob1: {
          '0%, 100%': { transform: 'translate(0px, 0px) scale(1)' },
          '50%': { transform: 'translate(60px, -40px) scale(1.15)' },
        },
        blob2: {
          '0%, 100%': { transform: 'translate(0px, 0px) scale(1)' },
          '50%': { transform: 'translate(-70px, 50px) scale(1.1)' },
        },
        blob3: {
          '0%, 100%': { transform: 'translate(0px, 0px) scale(1)' },
          '50%': { transform: 'translate(40px, 60px) scale(0.92)' },
        },
      },
    },
  },
  plugins: [],
};
