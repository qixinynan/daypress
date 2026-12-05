import './globals.css';

export const metadata = { title: 'daypress', description: '写下或口述今天发生的事，再编辑成一份自己的报纸。' };
export const viewport = { themeColor: '#ffffff' };

export default function RootLayout({ children }) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
