import Link from 'next/link'; // [database]

export default function HomePage() {
	return (
		<main className="flex min-h-screen flex-col items-center justify-center gap-4">
			<h1 className="text-2xl font-medium">ts-template</h1>

			{/* [database] */}
			<Link className="text-sm text-gray-600 hover:underline" href="/documents">
				documents
			</Link>
			{/* [/database] */}
		</main>
	);
}
