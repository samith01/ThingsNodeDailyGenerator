export default function SignIn({ credentials, onSignIn }) {
  const handleInputChange = (e) => {
    credentials.current[e.target.id] = e.target.value;
  };

  return (
    <div id="signInSection" className="max-w-md mx-auto bg-white shadow-xl rounded-xl p-8">
      <h3 className="text-2xl font-semibold text-center mb-6 text-gray-800">Sign In</h3>
      <div className="form-group mb-4">
        <label htmlFor="username" className="block text-sm font-medium text-gray-700 mb-2">
          Username
        </label>
        <input
          type="text"
          id="username"
          placeholder="Enter Username"
          onChange={handleInputChange}
          value={credentials.current['username']}
          className="w-full p-3 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
        />
      </div>
      <div className="form-group mb-6">
        <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
          Password
        </label>
        <input
          type="password"
          id="password"
          placeholder="Enter Password"
          onChange={handleInputChange}
          value={credentials.current['password']}
          className="w-full p-3 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
        />
      </div>
      <button
        id="signInButton"
        className="w-full py-3 px-4 bg-indigo-600 text-white font-semibold rounded-md hover:bg-indigo-700 transition-colors"
        onClick={onSignIn}
      >
        Sign In
      </button>
    </div>
  );
}
