import React from 'react';

const Header = () => {
    return (
        <header className="bg-white shadow-md">
            <div className="container mx-auto px-4 py-4 flex items-center">
                 <img src="https://cdnbbsr.s3waas.gov.in/s32d2ca7eedf739ef4c3800713ec482e1a/uploads/2023/04/2023042118.svg" alt="KVS Logo" className="h-16 mr-4"/>
                <div>
                    <h1 className="text-2xl font-bold text-brand-blue select-none">KVS Chhawla</h1>
                    <p className="text-md text-slate-600 select-none">Finance Data Handler</p>
                </div>
            </div>
        </header>
    );
};

export default Header;